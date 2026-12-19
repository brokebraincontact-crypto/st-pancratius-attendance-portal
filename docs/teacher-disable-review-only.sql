-- REVIEW ONLY — NOT A SUPABASE MIGRATION. DO NOT RUN.
-- Corrected against the schema facts supplied by the school for this review:
--   teachers.id is the teacher-row UUID; teachers.user_id is the Auth UUID (not interchangeable).
--   teachers.is_disabled is an existing nullable ordinary boolean; disabled_at and disabled_reason exist.
--   admins.user_id maps to Auth; admins.is_super_admin identifies the primary admin.
--   teacher_attendance.teacher_id references teachers.id; teacher_attendance.user_id is auth.uid().
--   public.attendance is student attendance and is intentionally untouched.
--   teacher_face_templates has ON DELETE CASCADE; this draft blocks teacher row deletion.
-- No `profiles` table, generated status column, teachers.user_id FK, `status` column,
-- service-role hard-delete workflow, or guessed columns are assumed.
--
-- REVIEW / test on a disposable restored project first. Confirm the existing helpers and exact
-- Storage folder conventions/policies before approval. This file is outside supabase/migrations/
-- deliberately, so the CLI cannot apply it as a migration by accident.

begin;

-- Required preflight on the restored copy (must return zero rows before the index below):
--   select lower(email), count(*) from public.teachers where email is not null
--   group by lower(email) having count(*) > 1;
-- A duplicate must be investigated without deleting teacher rows; do not proceed until an
-- owner-approved, row-preserving account-link plan is documented.
create unique index if not exists teachers_email_lower_unique_idx
  on public.teachers (lower(email)) where email is not null;

-- Short-lived single-use tokens are inserted only by the server route after it validates the
-- caller's bearer session, verifies admins.user_id + is_super_admin, and re-checks the password.
-- Authenticated clients have no table access and no EXECUTE privilege on the mutation RPC.
create table if not exists public.teacher_status_authorizations (
  token_hash text primary key,
  actor_user_id uuid not null,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  action text not null check (action in ('disable', 'reactivate')),
  expires_at timestamptz not null,
  auth_ban_applied boolean not null default false,
  prior_banned_until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.teacher_status_authorizations enable row level security;
revoke all on public.teacher_status_authorizations from public, anon, authenticated;
grant select, insert, delete on public.teacher_status_authorizations to service_role;

create table if not exists public.teacher_status_audit (
  id bigint generated always as identity primary key,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  action text not null check (action in ('disable', 'reactivate')),
  actor_user_id uuid not null,
  reason text not null check (length(trim(reason)) between 5 and 500),
  auth_ban_applied boolean not null default false,
  prior_banned_until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.teacher_status_audit enable row level security;
revoke all on public.teacher_status_audit from public, anon, authenticated;
grant select on public.teacher_status_audit to service_role;

create index if not exists teacher_status_audit_teacher_created_idx
  on public.teacher_status_audit (teacher_id, created_at desc);

-- A stable, SECURITY DEFINER helper is used by restrictive RLS policies. It keys identity by
-- teachers.user_id (never teachers.id = auth.uid()) and treats NULL is_disabled as not disabled.
create or replace function public.is_active_teacher_session()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.teachers t
    where t.user_id = auth.uid() and coalesce(t.is_disabled, false) = false
  );
$$;
revoke all on function public.is_active_teacher_session() from public, anon;
grant execute on function public.is_active_teacher_session() to authenticated, service_role;

-- The server-only RPC consumes the nonce AND changes the row/audit in the same transaction.
-- Direct authenticated/anon RPC invocation is denied at the ACL layer; service_role is only
-- held by the server route. Even service-role calls require a live, matching one-use row.
create or replace function public.apply_teacher_status_change(
  p_token_hash text,
  p_actor_user_id uuid,
  p_teacher_id uuid,
  p_action text,
  p_reason text
)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_auth_ban_applied boolean;
  v_prior_banned_until timestamptz;
  v_consumed boolean := false;
  v_updated_count integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'server authorization required' using errcode = '42501';
  end if;
  if p_action not in ('disable', 'reactivate') then raise exception 'invalid action'; end if;
  if coalesce(length(trim(p_reason)), 0) not between 5 and 500 then raise exception 'reason must be 5 to 500 characters'; end if;
  if not exists (
    select 1 from public.admins a
    where a.user_id = p_actor_user_id and a.is_super_admin is true
  ) then raise exception 'only the primary administrator may change teacher status' using errcode = '42501'; end if;
  if exists (
    select 1 from public.teachers t
    where t.id = p_teacher_id and t.user_id = p_actor_user_id
  ) then raise exception 'administrator cannot change their own linked teacher record'; end if;

  delete from public.teacher_status_authorizations a
  where a.token_hash = p_token_hash
    and a.actor_user_id = p_actor_user_id
    and a.teacher_id = p_teacher_id
    and a.action = p_action
    and a.expires_at > clock_timestamp()
  returning a.auth_ban_applied, a.prior_banned_until
  into v_auth_ban_applied, v_prior_banned_until;
  v_consumed := found;
  if not v_consumed then raise exception 'authorization expired, mismatched, or already used' using errcode = '42501'; end if;

  if p_action = 'disable' then
    update public.teachers
      set is_disabled = true,
          disabled_at = clock_timestamp(),
          disabled_reason = trim(p_reason)
      where id = p_teacher_id and coalesce(is_disabled, false) = false;
    get diagnostics v_updated_count = row_count;
  else
    update public.teachers
      set is_disabled = false
      where id = p_teacher_id and is_disabled is true;
    get diagnostics v_updated_count = row_count;
    select h.auth_ban_applied, h.prior_banned_until
      into v_auth_ban_applied, v_prior_banned_until
      from public.teacher_status_audit h
      where h.teacher_id = p_teacher_id and h.action = 'disable'
      order by h.created_at desc, h.id desc
      limit 1;
    if not found then raise exception 'disable audit entry missing; refuse reactivation'; end if;
  end if;
  if v_updated_count = 0 then raise exception 'teacher status did not change'; end if;

  insert into public.teacher_status_audit
    (teacher_id, action, actor_user_id, reason, auth_ban_applied, prior_banned_until)
  values
    (p_teacher_id, p_action, p_actor_user_id, trim(p_reason), coalesce(v_auth_ban_applied, false), v_prior_banned_until);
end;
$$;
revoke all on function public.apply_teacher_status_change(text, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.apply_teacher_status_change(text, uuid, uuid, text, text) to service_role;

-- Explicitly reject teacher hard deletes, including legacy service-role removal code. Re-adding
-- is a status reactivation; face templates and attendance history remain attached to the row.
create or replace function public.prevent_teacher_hard_delete()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  raise exception 'Teachers are retained; use the audited disable/reactivate workflow instead.' using errcode = '42501';
end;
$$;
drop trigger if exists prevent_teacher_hard_delete on public.teachers;
create trigger prevent_teacher_hard_delete
before delete on public.teachers
for each row execute function public.prevent_teacher_hard_delete();
revoke delete on public.teachers from public, anon, authenticated;

-- Extra RLS restrictions are ANDed with the existing permissive policies; they do not replace
-- the existing role/ownership checks. public.is_admin() and public.is_super() are existing
-- helpers referenced by this repository's currently checked-in production security SQL.
drop policy if exists teachers_active_session_restrictive on public.teachers;
create policy teachers_active_session_restrictive on public.teachers
  as restrictive for all to authenticated
  using (public.is_admin() or public.is_active_teacher_session())
  with check (public.is_admin() or public.is_active_teacher_session());

drop policy if exists teacher_attendance_active_session_restrictive on public.teacher_attendance;
create policy teacher_attendance_active_session_restrictive on public.teacher_attendance
  as restrictive for all to authenticated
  using (public.is_admin() or (user_id = auth.uid() and public.is_active_teacher_session()))
  with check (
    public.is_admin() or (
      user_id = auth.uid()
      and public.is_active_teacher_session()
      and exists (
        select 1 from public.teachers t
        where t.id = teacher_id and t.user_id = auth.uid()
      )
    )
  );

drop policy if exists teacher_attendance_logs_active_session_restrictive on public.teacher_attendance_logs;
create policy teacher_attendance_logs_active_session_restrictive on public.teacher_attendance_logs
  as restrictive for all to authenticated
  using (public.is_admin() or public.is_active_teacher_session())
  with check (public.is_admin() or public.is_active_teacher_session());

drop policy if exists teacher_face_templates_active_session_restrictive on public.teacher_face_templates;
create policy teacher_face_templates_active_session_restrictive on public.teacher_face_templates
  as restrictive for all to authenticated
  using (public.is_admin() or public.is_active_teacher_session())
  with check (public.is_admin() or public.is_active_teacher_session());

drop policy if exists teacher_photos_active_session_restrictive on storage.objects;
create policy teacher_photos_active_session_restrictive on storage.objects
  as restrictive for all to authenticated
  using (
    bucket_id not in ('teacher-faces', 'attendance-photos')
    or public.is_admin()
    or public.is_active_teacher_session()
  )
  with check (
    bucket_id not in ('teacher-faces', 'attendance-photos')
    or public.is_admin()
    or public.is_active_teacher_session()
  );

-- Preserve the existing narrow column grants on teachers. Do not grant status-column UPDATE to
-- authenticated users. Confirm in the restored copy that the current column-level grant list is
-- still active before approval; only service_role's server RPC should write the status columns.
revoke update (is_disabled, disabled_at, disabled_reason) on public.teachers from public, anon, authenticated;

commit;

-- End of review draft. No execution, migration application, or production change was performed.
