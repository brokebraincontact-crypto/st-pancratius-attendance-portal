-- St Pancratius portal: Disable / Re-enable / Remove teacher, with an account log.
-- Run once, after 20261214_2027_portal_security.sql. It runs as one transaction: if any
-- check below fails, nothing is changed. No teacher, login or attendance row is altered
-- by running this file.

begin;

-- 1. Keep attendance history when a teacher is removed.
--    Today both links are ON DELETE CASCADE, so deleting a teacher or their login would
--    erase their attendance. SET NULL cannot be used: it updates each row, and the
--    guard_teacher_attendance trigger rejects every update that is not a sign-out.
--    New rows are still checked by the attendance_insert_self policy.
alter table public.teacher_attendance drop constraint if exists teacher_attendance_teacher_id_fkey;
alter table public.teacher_attendance drop constraint if exists teacher_attendance_user_id_fkey;

-- 2. Account log: who disabled, re-enabled or removed whom, and when.
--    Admins can read it. Only the two functions below can write to it.
create table if not exists public.teacher_account_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  action text not null check (action in ('disabled', 're-enabled', 'removed')),
  teacher_id uuid not null,
  teacher_name text,
  teacher_email text,
  admin_id uuid not null,
  admin_name text,
  admin_email text
);
alter table public.teacher_account_log enable row level security;
drop policy if exists teacher_account_log_admin_read on public.teacher_account_log;
create policy teacher_account_log_admin_read on public.teacher_account_log
  for select to authenticated using (public.is_admin());
revoke all on public.teacher_account_log from public, anon, authenticated, service_role;
grant select on public.teacher_account_log to authenticated;

-- 3. Finds the login(s) behind a teacher record. Refuses if one belongs to an administrator.
create or replace function public.teacher_login_ids(p_user_id uuid, p_email text)
returns uuid[] language plpgsql stable security definer set search_path = public as $$
declare ids uuid[];
begin
  select coalesce(array_agg(u.id), '{}') into ids
  from auth.users u where u.id = p_user_id or lower(u.email) = lower(p_email);
  if exists (
    select 1 from public.admins a
    where a.user_id = any(ids) or lower(a.email) = lower(p_email)
       or lower(a.email) in (select lower(u.email) from auth.users u where u.id = any(ids))
  ) then raise exception 'This login belongs to an administrator'; end if;
  return ids;
end $$;
revoke all on function public.teacher_login_ids(uuid, text) from public, anon, authenticated, service_role;

-- 4. Disable / Re-enable. Called with the admin's own session; primary administrator only.
create or replace function public.set_teacher_disabled(p_teacher_id uuid, p_disabled boolean)
returns void language plpgsql security definer set search_path = public as $$
declare t public.teachers%rowtype; ids uuid[];
begin
  if auth.uid() is null or public.is_super() is not true then
    raise exception 'Only the primary administrator can disable or re-enable teachers';
  end if;
  if p_disabled is null then raise exception 'Choose disable or re-enable'; end if;
  select * into t from public.teachers where id = p_teacher_id for update;
  if not found then raise exception 'Teacher not found'; end if;
  if coalesce(t.is_disabled, false) = p_disabled then return; end if;

  ids := public.teacher_login_ids(t.user_id, t.email);
  update auth.users set banned_until = case when p_disabled then now() + interval '100 years' end
  where id = any(ids);
  update public.teachers
  set is_disabled = p_disabled, disabled_at = case when p_disabled then now() end, disabled_reason = null
  where id = t.id;

  insert into public.teacher_account_log(action, teacher_id, teacher_name, teacher_email, admin_id, admin_name, admin_email)
  select case when p_disabled then 'disabled' else 're-enabled' end, t.id, t.full_name, t.email, auth.uid(), a.full_name, a.email
  from public.admins a where lower(a.email) = lower(auth.jwt()->>'email') limit 1;
end $$;
revoke all on function public.set_teacher_disabled(uuid, boolean) from public, anon, service_role;
grant execute on function public.set_teacher_disabled(uuid, boolean) to authenticated;

-- 5. A disabled teacher who still has the portal open cannot mark attendance either.
drop policy if exists attendance_insert_not_disabled on public.teacher_attendance;
create policy attendance_insert_not_disabled on public.teacher_attendance
  as restrictive for insert to authenticated
  with check (not exists (select 1 from public.teachers t where t.id = teacher_id and t.is_disabled));

-- 6. Remove: login, profile and face templates go together or not at all.
--    Only the server key can call this. The portal server checks the admin's password first.
create or replace function public.remove_teacher_account(p_teacher_id uuid, p_admin_id uuid)
returns uuid[] language plpgsql security definer set search_path = public as $$
declare t public.teachers%rowtype; adm public.admins%rowtype; ids uuid[];
begin
  select a.* into adm from public.admins a join auth.users u on lower(u.email) = lower(a.email)
  where u.id = p_admin_id and a.is_super_admin is true;
  if not found then raise exception 'Only the primary administrator can remove teachers'; end if;
  select * into t from public.teachers where id = p_teacher_id for update;
  if not found then raise exception 'Teacher not found'; end if;

  ids := public.teacher_login_ids(t.user_id, t.email);
  delete from public.teacher_face_templates where teacher_id = t.id or lower(teacher_email) = lower(t.email);
  delete from public.teachers where id = t.id;
  delete from auth.users where id = any(ids);

  insert into public.teacher_account_log(action, teacher_id, teacher_name, teacher_email, admin_id, admin_name, admin_email)
  values ('removed', t.id, t.full_name, t.email, p_admin_id, adm.full_name, adm.email);
  return ids;
end $$;
revoke all on function public.remove_teacher_account(uuid, uuid) from public, anon, authenticated;
grant execute on function public.remove_teacher_account(uuid, uuid) to service_role;

-- 7. Safety checks. Any failure here cancels the whole file.
do $$
declare bad text;
begin
  select string_agg(conrelid::regclass || '.' || conname, ', ') into bad from pg_constraint
  where contype = 'f' and conrelid = 'public.teacher_attendance'::regclass
    and confrelid in ('public.teachers'::regclass, 'auth.users'::regclass);
  if bad is not null then raise exception 'Attendance is still linked to deletable records: %', bad; end if;

  select string_agg(conrelid::regclass || '.' || conname, ', ') into bad from pg_constraint
  where contype = 'f' and confdeltype in ('a', 'r')
    and confrelid in ('public.teachers'::regclass, 'auth.users'::regclass);
  if bad is not null then raise exception 'These links would block removing a teacher: %', bad; end if;

  if not (has_table_privilege('auth.users', 'select') and has_table_privilege('auth.users', 'update')
          and has_table_privilege('auth.users', 'delete')) or row_security_active('auth.users') then
    raise exception 'This database role cannot manage logins in auth.users';
  end if;
end $$;

commit;
