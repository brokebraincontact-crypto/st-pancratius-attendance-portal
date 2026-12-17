-- St Pancratius portal: security logs, login lockout tables, and safe teacher removal.
-- Run once in Supabase SQL Editor AFTER 20261214_2027_portal_security.sql. Back up first.
-- Nothing here touches existing auth users or passwords.

begin;

-- ---------- Security log (read-only for admins; written only by the server) ----------
create table if not exists public.security_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event text not null,
  severity text not null default 'info' check (severity in ('info','warn','alert')),
  actor_user_id uuid,
  actor_email text,
  target text,
  ip text,
  user_agent text,
  details jsonb not null default '{}'::jsonb
);
create index if not exists security_logs_created_idx on public.security_logs (created_at desc);
create index if not exists security_logs_event_idx on public.security_logs (event, created_at desc);
create index if not exists security_logs_ip_idx on public.security_logs (ip, created_at desc);

-- ---------- Login attempts + IP blocks (server only: RLS on, no policies) ----------
create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null,
  ip text,
  success boolean not null
);
create index if not exists login_attempts_email_idx on public.login_attempts (lower(email), created_at desc);
create index if not exists login_attempts_ip_idx on public.login_attempts (ip, created_at desc);

create table if not exists public.ip_blocks (
  ip text primary key,
  blocked_until timestamptz not null,
  reason text,
  created_at timestamptz not null default now()
);

alter table public.security_logs enable row level security;
alter table public.login_attempts enable row level security;
alter table public.ip_blocks enable row level security;

drop policy if exists security_logs_admin_read on public.security_logs;
create policy security_logs_admin_read on public.security_logs
  for select to authenticated using (public.is_admin());

revoke all on public.security_logs, public.login_attempts, public.ip_blocks from anon, authenticated;
grant select on public.security_logs to authenticated;

-- ---------- Teacher removal: one transaction, service role only ----------
create or replace function public.remove_teacher_records(p_teacher_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.teachers%rowtype;
  n_faces int := 0; n_notes int := 0; n_tt int := 0;
begin
  select * into t from public.teachers where id = p_teacher_id for update;
  if not found then raise exception 'teacher_not_found'; end if;

  delete from public.teacher_face_templates where lower(teacher_email) = lower(t.email);
  get diagnostics n_faces = row_count;

  if t.user_id is not null then
    delete from public.notifications where user_id = t.user_id;
    get diagnostics n_notes = row_count;
  end if;

  delete from public.timetable_entries where lower(teacher_email) = lower(t.email);
  get diagnostics n_tt = row_count;

  -- Attendance rows are intentionally kept: they store teacher_name/teacher_email themselves
  -- and are the school's record. If a foreign key from them blocks this delete, the whole
  -- function rolls back and the app shows "Could not remove teacher. Try again."
  delete from public.teachers where id = p_teacher_id;

  return jsonb_build_object('face_templates', n_faces, 'notifications', n_notes, 'timetable_entries', n_tt);
end;
$$;

revoke all on function public.remove_teacher_records(uuid) from public, anon, authenticated;
grant execute on function public.remove_teacher_records(uuid) to service_role;

-- ---------- Upload hardening: images only, 2 MB ----------
update storage.buckets
set file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id in ('avatars','teacher-faces','attendance-photos','site-assets');

commit;
