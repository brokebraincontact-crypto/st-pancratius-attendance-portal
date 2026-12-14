-- St Pancratius portal security and 2027 profile support
-- Run once in Supabase SQL Editor after backing up the database.
-- Existing auth users/passwords and the primary account are preserved.

begin;

-- Keep the existing primary login mapped to the one privileged admin record.
update public.admins
set role = 'super_admin', is_super_admin = true, updated_at = now()
where lower(email) = 'brokebraincontact@gmail.com';

alter table public.admins
  add column if not exists first_name text,
  add column if not exists surname text,
  add column if not exists phone text,
  add column if not exists location text,
  add column if not exists profile_picture_url text,
  add column if not exists updated_at timestamptz default now();

alter table public.teachers
  add column if not exists first_name text,
  add column if not exists surname text,
  add column if not exists dashboard_picture_url text,
  add column if not exists attendance_face_url text,
  add column if not exists face_enrolled_at timestamptz,
  add column if not exists face_enrolled_lat double precision,
  add column if not exists face_enrolled_lng double precision;

alter table public.site_settings
  add column if not exists updated_by text;

alter table public.admin_invites
  add column if not exists name text,
  add column if not exists whatsapp_phone text,
  add column if not exists invite_link text,
  add column if not exists role text not null default 'secondary_admin',
  add column if not exists used boolean not null default false,
  add column if not exists used_at timestamptz,
  add column if not exists used_by_email text,
  add column if not exists is_revoked boolean not null default false,
  add column if not exists status text not null default 'pending';

update public.admin_invites
set used = (used_at is not null),
    is_revoked = (is_revoked or status = 'revoked'),
    status = case when is_revoked or status = 'revoked' then 'revoked' when used_at is not null then 'accepted' when expires_at < now() then 'expired' else 'pending' end;

create or replace function public.create_admin_invite(p_email text, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare c text; e text := lower(trim(coalesce(p_email,'')));
begin
  if auth.uid() is null or not public.is_super() then raise exception 'Only the primary administrator can invite admins'; end if;
  if e = '' or position('@' in e) < 2 then raise exception 'A valid email address is required'; end if;
  if exists(select 1 from public.teachers where lower(email)=e) then raise exception 'Already a Teacher'; end if;
  if exists(select 1 from public.admins where lower(email)=e) then raise exception 'Already an Admin'; end if;
  update public.admin_invites set status='revoked', is_revoked=true where lower(email)=e and status='pending';
  loop
    c := (floor(random()*900000)+100000)::int::text;
    exit when not exists(select 1 from public.admin_invites where invite_code=c);
  end loop;
  insert into public.admin_invites(email,full_name,name,invite_code,created_by,expires_at,status,role,used,is_revoked)
  values(e,nullif(trim(coalesce(p_name,'')),''),nullif(trim(coalesce(p_name,'')),''),c,auth.uid(),now()+interval '24 hours','pending','secondary_admin',false,false);
  return c;
end $$;
grant execute on function public.create_admin_invite(text,text) to authenticated;

-- Fill the new name fields from existing profiles without overwriting entered names.
update public.admins set first_name = nullif(split_part(coalesce(full_name,''),' ',1), '') where first_name is null;
update public.admins set surname = nullif(regexp_replace(coalesce(full_name,''),'^\S+\s*',''), '') where surname is null;
update public.teachers set first_name = nullif(split_part(coalesce(full_name,''),' ',1), '') where first_name is null;
update public.teachers set surname = nullif(regexp_replace(coalesce(full_name,''),'^\S+\s*',''), '') where surname is null;
update public.teachers set dashboard_picture_url = coalesce(dashboard_picture_url, profile_photo_url, avatar_url) where dashboard_picture_url is null;
update public.teachers set attendance_face_url = coalesce(attendance_face_url, face_photo_url) where attendance_face_url is null;

-- Indexes supporting the common paginated/date/email filters.
create index if not exists teachers_email_lower_idx on public.teachers (lower(email));
create index if not exists admins_email_lower_idx on public.admins (lower(email));
create index if not exists teacher_attendance_email_date_idx on public.teacher_attendance (lower(teacher_email), date desc);
create index if not exists timetable_entries_email_day_idx on public.timetable_entries (lower(teacher_email), lower(day));
create unique index if not exists teacher_attendance_teacher_date_uidx on public.teacher_attendance (teacher_id, date);
create unique index if not exists teacher_face_templates_teacher_uidx on public.teacher_face_templates (teacher_id);

-- Ensure primary identity and role cannot be altered through ordinary authenticated requests.
create or replace function public.guard_admin_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) <> lower(old.email) then raise exception 'Admin email is locked'; end if;
  if new.is_super_admin is distinct from old.is_super_admin or new.role is distinct from old.role then
    raise exception 'Admin permission fields are locked';
  end if;
  if new.user_id is distinct from old.user_id and not (old.user_id is null and new.user_id=auth.uid() and lower(new.email)=lower(coalesce(auth.jwt()->>'email',''))) then
    raise exception 'Admin account linking is not permitted';
  end if;
  if lower(old.email) = 'brokebraincontact@gmail.com' and (new.is_super_admin is not true or new.role <> 'super_admin') then
    raise exception 'Primary administrator protection is active';
  end if;
  return new;
end $$;
drop trigger if exists guard_admin_profile_fields on public.admins;
create trigger guard_admin_profile_fields before update on public.admins for each row execute function public.guard_admin_profile_fields();

-- Enforce teacher ownership for sensitive identity fields, and permit only first enrollment
-- of an attendance face template by that teacher. Administrators may change a template only
-- through an approved privileged workflow.
create or replace function public.guard_teacher_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id or lower(new.email) <> lower(old.email)
     or new.is_disabled is distinct from old.is_disabled or new.disabled_at is distinct from old.disabled_at
     or new.disabled_reason is distinct from old.disabled_reason then
    raise exception 'Protected teacher account fields cannot be changed';
  end if;
  if old.face_photo_url is not null and new.face_photo_url is distinct from old.face_photo_url then
    raise exception 'Attendance face re-enrollment requires administrator approval';
  end if;
  if old.face_descriptor is not null and new.face_descriptor is distinct from old.face_descriptor then
    raise exception 'Attendance face re-enrollment requires administrator approval';
  end if;
  return new;
end $$;
drop trigger if exists guard_teacher_profile_fields on public.teachers;
create trigger guard_teacher_profile_fields before update on public.teachers for each row execute function public.guard_teacher_profile_fields();

-- Move the existing face photo/descriptor into the dedicated reference table when possible.
insert into public.teacher_face_templates(teacher_id, teacher_email, face_image_url, face_descriptor, enrolled_at, is_active)
select id, email, coalesce(attendance_face_url, face_photo_url), face_descriptor, coalesce(face_enrolled_at, updated_at, created_at), true
from public.teachers where coalesce(attendance_face_url, face_photo_url) is not null
on conflict (teacher_id) do nothing;

create or replace function public.sync_first_face_template()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.face_photo_url is not null and (tg_op = 'INSERT' or old.face_photo_url is null) then
    insert into public.teacher_face_templates(teacher_id, teacher_email, face_image_url, face_descriptor, enrolled_at, enrolled_lat, enrolled_lng, is_active)
    values(new.id, new.email, new.face_photo_url, new.face_descriptor, coalesce(new.face_enrolled_at, now()), new.face_enrolled_lat, new.face_enrolled_lng, true)
    on conflict (teacher_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists sync_first_face_template on public.teachers;
create trigger sync_first_face_template after insert or update of face_photo_url on public.teachers for each row execute function public.sync_first_face_template();

-- Settings audit trail. A public read policy below expressly excludes secret-like keys.
create or replace function public.audit_site_setting_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.site_settings_logs(setting_key, old_value, new_value, changed_by, changed_at)
  values(new.key, case when tg_op = 'INSERT' then null else old.value end, new.value,
         coalesce(auth.jwt()->>'email','system'), now());
  new.updated_at := now();
  new.updated_by := coalesce(auth.jwt()->>'email','system');
  return new;
end $$;
drop trigger if exists audit_site_setting_change on public.site_settings;
create trigger audit_site_setting_change before insert or update on public.site_settings for each row execute function public.audit_site_setting_change();

-- Invitation consumption must be bound to the authenticated JWT email and remain single-use under concurrency.
create or replace function public.consume_admin_invite(code text, user_email text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.admin_invites%rowtype; em text := lower(trim(coalesce(user_email,''))); uid uuid := auth.uid();
begin
  if uid is null or em = '' or em <> lower(coalesce(auth.jwt()->>'email','')) then
    return json_build_object('ok',false,'reason','Invite email must match the signed-in account.');
  end if;
  select * into r from public.admin_invites where invite_code=code for update;
  if not found then return json_build_object('ok',false,'reason','Invalid invite code.'); end if;
  if r.is_revoked or r.status='revoked' then return json_build_object('ok',false,'reason','Invite revoked.'); end if;
  if r.used_at is not null or r.used then return json_build_object('ok',false,'reason','Invite already used.'); end if;
  if r.expires_at < now() then return json_build_object('ok',false,'reason','Invite expired.'); end if;
  if lower(trim(r.email)) <> em then return json_build_object('ok',false,'reason','This invite was issued to a different email address.'); end if;
  update public.admin_invites set used_at=now(),used_by_email=em,used=true,status='accepted' where id=r.id;
  return json_build_object('ok',true);
end $$;
revoke all on function public.consume_admin_invite(text,text) from public,anon;
grant execute on function public.consume_admin_invite(text,text) to authenticated;

-- New invitations create an independent secondary_admin row.
create or replace function public.accept_admin_invite(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  em text := lower(coalesce(auth.jwt()->>'email',''));
  uid uuid := auth.uid();
  result json;
  invite_row public.admin_invites%rowtype;
begin
  if em = '' or uid is null then return 'not_authenticated'; end if;
  if exists(select 1 from public.admins a where lower(a.email)=em) then
    update public.admins set user_id=coalesce(user_id,uid) where lower(email)=em;
    return 'ok';
  end if;
  result := public.consume_admin_invite(p_code, em);
  if not coalesce((result->>'ok')::boolean,false) then return coalesce(result->>'reason','invalid'); end if;
  select * into invite_row from public.admin_invites where invite_code=p_code limit 1;
  insert into public.admins(email,full_name,first_name,surname,phone,role,is_super_admin,user_id)
  values(em,coalesce(nullif(invite_row.name,''),nullif(invite_row.full_name,''),split_part(em,'@',1)),
         nullif(split_part(coalesce(invite_row.name,invite_row.full_name,split_part(em,'@',1)),' ',1),''),
         nullif(regexp_replace(coalesce(invite_row.name,invite_row.full_name,''),'^\S+\s*',''),''),
         invite_row.whatsapp_phone,'secondary_admin',false,uid);
  update public.admin_invites set used=true,status='accepted' where id=invite_row.id;
  return 'ok';
end $$;
grant execute on function public.accept_admin_invite(text) to authenticated;

-- The RPC geofence check and trigger use only site_settings as the source of truth.
create or replace function public.portal_distance_meters(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns double precision language sql immutable strict as $$
  select 6371000 * 2 * asin(sqrt(power(sin(radians(lat2-lat1)/2),2) + cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lon2-lon1)/2),2)))
$$;

create or replace function public.guard_teacher_attendance()
returns trigger language plpgsql security definer set search_path = public as $$
declare school_lat double precision; school_lng double precision; radius_m double precision; distance_m double precision;
  late_cutoff text; lagos_time time;
begin
  select nullif(value #>> '{}','')::double precision into school_lat from public.site_settings where key='school_lat';
  select nullif(value #>> '{}','')::double precision into school_lng from public.site_settings where key='school_lng';
  select coalesce(nullif(value #>> '{}','')::double precision,200) into radius_m from public.site_settings where key='school_radius_meters';
  if school_lat is null or school_lng is null then raise exception 'School location is not configured. Attendance is unavailable until an administrator sets it.'; end if;
  if radius_m is null or radius_m < 25 or radius_m > 2000 then raise exception 'School geofence radius is invalid'; end if;
  if tg_op='INSERT' then
    if new.user_id <> auth.uid() or lower(new.teacher_email) <> lower(coalesce(auth.jwt()->>'email','')) then raise exception 'Attendance must belong to the signed-in teacher'; end if;
    if new.sign_in_lat is null or new.sign_in_lng is null then raise exception 'Location is required to mark attendance'; end if;
    distance_m := public.portal_distance_meters(school_lat,school_lng,new.sign_in_lat,new.sign_in_lng);
    if distance_m > radius_m then raise exception 'Outside school geofence'; end if;
    if new.face_match_score is null or new.face_match_score < 50 or new.face_match_score > 100 then raise exception 'Face verification failed'; end if;
    if new.sign_in_photo_url is null or new.sign_in_photo_url not like auth.uid()::text || '/%' then raise exception 'A private live sign-in photo is required'; end if;
    new.date := timezone('Africa/Lagos', now())::date;
    new.sign_in_time := now();
    new.sign_in_inside_school := true;
    new.sign_in_distance_meters := round(distance_m);
    select value #>> '{}' into late_cutoff from public.site_settings where key='late_time';
    late_cutoff := coalesce(late_cutoff,'08:00');
    lagos_time := timezone('Africa/Lagos', now())::time;
    if late_cutoff !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Configured late time is invalid'; end if;
    new.late_minutes := greatest(0, floor(extract(epoch from (lagos_time - late_cutoff::time))/60)::integer);
    new.is_late := new.late_minutes > 0;
    new.status := case when new.is_late then 'late' else 'present' end;
    new.note := case when new.is_late then format('Signed in %s minute(s) after %s', new.late_minutes, late_cutoff) else 'Signed in on time' end;
    return new;
  end if;
  if new.user_id <> auth.uid() or lower(new.teacher_email) <> lower(coalesce(auth.jwt()->>'email','')) then raise exception 'Attendance belongs to another account'; end if;
  if old.sign_out_time is not null then raise exception 'You have already signed out today'; end if;
  if old.sign_in_time is null then raise exception 'Sign in before signing out'; end if;
  if new.sign_out_lat is null or new.sign_out_lng is null then raise exception 'Location is required to sign out'; end if;
  distance_m := public.portal_distance_meters(school_lat,school_lng,new.sign_out_lat,new.sign_out_lng);
  if distance_m > radius_m then raise exception 'Outside school geofence'; end if;
  if new.sign_out_photo_url is null or new.sign_out_photo_url not like auth.uid()::text || '/%' then raise exception 'A private live sign-out photo is required'; end if;
  if (to_jsonb(new) - array['sign_out_time','sign_out_lat','sign_out_lng','sign_out_distance_meters','sign_out_inside_school','sign_out_photo_url','status','updated_at'])
      is distinct from (to_jsonb(old) - array['sign_out_time','sign_out_lat','sign_out_lng','sign_out_distance_meters','sign_out_inside_school','sign_out_photo_url','status','updated_at']) then
    raise exception 'Attendance records are immutable';
  end if;
  new.sign_out_time := now();
  new.sign_out_inside_school := true;
  new.sign_out_distance_meters := round(distance_m);
  new.status := 'signed_out';
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_teacher_attendance on public.teacher_attendance;
create trigger guard_teacher_attendance before insert or update on public.teacher_attendance for each row execute function public.guard_teacher_attendance();

-- Drop permissive legacy policies first. RLS policies are permissive by default and OR together.
do $$ declare p record; begin
  for p in select schemaname,tablename,policyname from pg_policies where schemaname='public' and tablename in
    ('admins','teachers','teacher_attendance','teacher_attendance_logs','teacher_face_templates','site_settings','site_settings_logs','admin_invites','timetables','timetable_entries','notifications')
  loop execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename); end loop;
end $$;

alter table public.admins enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_attendance enable row level security;
alter table public.teacher_attendance_logs enable row level security;
alter table public.teacher_face_templates enable row level security;
alter table public.site_settings enable row level security;
alter table public.site_settings_logs enable row level security;
alter table public.admin_invites enable row level security;
alter table public.timetables enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.notifications enable row level security;

-- Profiles: admin profile only self editable; teachers only their own record editable.
create policy admins_select_self_or_primary on public.admins for select to authenticated using (lower(email)=lower(coalesce(auth.jwt()->>'email','')) or public.is_super());
create policy admins_update_self on public.admins for update to authenticated using (lower(email)=lower(coalesce(auth.jwt()->>'email',''))) with check (lower(email)=lower(coalesce(auth.jwt()->>'email','')));
create policy teachers_select_self_or_admin on public.teachers for select to authenticated using (public.is_admin() or user_id=auth.uid() or lower(email)=lower(coalesce(auth.jwt()->>'email','')));
create policy teachers_insert_self_or_admin on public.teachers for insert to authenticated with check (public.is_admin() or user_id=auth.uid() or lower(email)=lower(coalesce(auth.jwt()->>'email','')));
create policy teachers_update_self_only on public.teachers for update to authenticated using (user_id=auth.uid() or lower(email)=lower(coalesce(auth.jwt()->>'email',''))) with check (user_id=auth.uid() or lower(email)=lower(coalesce(auth.jwt()->>'email','')));
-- No teacher/admin client delete policy for teachers; account deletion belongs to a service-only workflow.

-- Legacy student data: remove the old allow-all policies. No teacher or secondary administrator
-- client may access these records; primary access is retained only for any legacy maintenance.
do $$ declare p record; begin
  for p in select tablename,policyname from pg_policies where schemaname='public' and tablename in ('students','attendance')
  loop execute format('drop policy if exists %I on public.%I',p.policyname,p.tablename); end loop;
end $$;
alter table public.students enable row level security;
alter table public.attendance enable row level security;
create policy legacy_student_data_primary_only on public.students for all to authenticated using (public.is_super()) with check (public.is_super());
create policy legacy_attendance_primary_only on public.attendance for all to authenticated using (public.is_super()) with check (public.is_super());
revoke all on public.students,public.attendance from anon;

-- Attendance: administrators read reports; teachers read/insert their own rows and can only sign out.
create policy attendance_select_self_or_admin on public.teacher_attendance for select to authenticated using (public.is_admin() or user_id=auth.uid());
create policy attendance_insert_self on public.teacher_attendance for insert to authenticated with check (
  user_id=auth.uid() and lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')) and exists(select 1 from public.teachers t where t.id=teacher_id and (t.user_id=auth.uid() or lower(t.email)=lower(coalesce(auth.jwt()->>'email',''))))
);
create policy attendance_signout_self on public.teacher_attendance for update to authenticated using (user_id=auth.uid() and lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')) and sign_out_time is null) with check (user_id=auth.uid() and lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')));
-- No DELETE policy. Keep only the sign-out columns writable by authenticated clients.
revoke insert,update,delete on public.teacher_attendance from anon,authenticated;
grant insert(teacher_id,user_id,teacher_name,teacher_email,sign_in_lat,sign_in_lng,sign_in_photo_url,face_match_score,device_info) on public.teacher_attendance to authenticated;
grant update(sign_out_time,sign_out_lat,sign_out_lng,sign_out_distance_meters,sign_out_inside_school,sign_out_photo_url,updated_at) on public.teacher_attendance to authenticated;

-- Attendance attempt logs are append-only; teachers may see only their own and admins may review all.
create policy attendance_logs_read_self_admin on public.teacher_attendance_logs for select to authenticated using (public.is_admin() or lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')));
create policy attendance_logs_insert_self on public.teacher_attendance_logs for insert to authenticated with check (public.is_admin() or lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')));

-- Face templates are viewable by the owner and admin; only the privileged primary workflow can maintain them.
create policy face_template_read_self_admin on public.teacher_face_templates for select to authenticated using (public.is_admin() or lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')));
create policy face_template_insert_primary on public.teacher_face_templates for insert to authenticated with check (public.is_super());
create policy face_template_update_primary on public.teacher_face_templates for update to authenticated using (public.is_super()) with check (public.is_super());
create policy face_template_delete_primary on public.teacher_face_templates for delete to authenticated using (public.is_super());

-- Site settings publicly exposes non-secret visual/school configuration only. Only primary can write.
create policy site_settings_public_config_read on public.site_settings for select to anon,authenticated using (key = any(array['school_name_full','school_address','school_lat','school_lng','school_radius_meters','late_time','geofence_enabled','site_content','primary_color','theme','wallpaper_id','banner_image_url']::text[]));
create policy site_settings_primary_insert on public.site_settings for insert to authenticated with check (public.is_super());
create policy site_settings_primary_update on public.site_settings for update to authenticated using (public.is_super()) with check (public.is_super());
create policy site_settings_primary_delete on public.site_settings for delete to authenticated using (public.is_super());
create policy settings_log_read_admin on public.site_settings_logs for select to authenticated using (public.is_admin());

-- Invites: primary only; accepted/expired/revoked invites cannot be reused.
create policy invites_primary_select on public.admin_invites for select to authenticated using (public.is_super());
create policy invites_primary_insert on public.admin_invites for insert to authenticated with check (public.is_super() and role='secondary_admin');
create policy invites_primary_update on public.admin_invites for update to authenticated using (public.is_super()) with check (public.is_super());
create policy invites_primary_delete on public.admin_invites for delete to authenticated using (public.is_super());

-- Timetable document list is available to authenticated staff; uploads and edits require primary admin.
create policy timetables_staff_read on public.timetables for select to authenticated using (true);
create policy timetables_primary_insert on public.timetables for insert to authenticated with check (public.is_super());
create policy timetables_primary_update on public.timetables for update to authenticated using (public.is_super()) with check (public.is_super());
create policy timetables_primary_delete on public.timetables for delete to authenticated using (public.is_super());
create policy timetable_entries_staff_read on public.timetable_entries for select to authenticated using (public.is_admin() or lower(teacher_email)=lower(coalesce(auth.jwt()->>'email','')));
create policy timetable_entries_primary_insert on public.timetable_entries for insert to authenticated with check (public.is_super());
create policy timetable_entries_primary_update on public.timetable_entries for update to authenticated using (public.is_super()) with check (public.is_super());
create policy timetable_entries_primary_delete on public.timetable_entries for delete to authenticated using (public.is_super());

-- Teachers can read their notifications and mark their own as read; admins can review, not erase.
create policy notifications_select_self_admin on public.notifications for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy notifications_insert_self on public.notifications for insert to authenticated with check (user_id=auth.uid());
create policy notifications_update_self on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
revoke update,delete on public.notifications from anon,authenticated;
grant update(is_read) on public.notifications to authenticated;

-- Explicit grants work with the RLS policies above; sensitive columns are not writable by clients.
grant select on public.admins,public.teachers,public.teacher_attendance,public.teacher_attendance_logs,public.teacher_face_templates,public.site_settings,public.site_settings_logs,public.admin_invites,public.timetables,public.timetable_entries,public.notifications to authenticated;
grant select,insert,update,delete on public.students,public.attendance to authenticated;
revoke all on public.site_settings from anon;
grant select on public.site_settings to anon;
grant insert,update,delete on public.site_settings to authenticated;
revoke update on public.admins from anon,authenticated;
grant update(first_name,surname,full_name,phone,location,profile_picture_url,avatar_url,updated_at) on public.admins to authenticated;
revoke update on public.teachers from anon,authenticated;
grant update(first_name,surname,full_name,phone,address,subjects,subject,streams,class_name,profile_photo_url,dashboard_picture_url,avatar_url,face_photo_url,face_descriptor,updated_at) on public.teachers to authenticated;
grant insert on public.admin_invites,public.timetables,public.timetable_entries,public.teacher_attendance_logs,public.notifications to authenticated;
grant update on public.admin_invites,public.timetables,public.timetable_entries to authenticated;
grant delete on public.admin_invites,public.timetables,public.timetable_entries,public.teacher_face_templates to authenticated;

-- Timetable documents are private at the object store; storage access requires an authenticated
-- staff session. Upload and deletion are primary-admin-only. The app should use signed URLs.
insert into storage.buckets(id,name,public) values('timetables','timetables',false)
on conflict(id) do update set public=false;
drop policy if exists sa_ins on storage.objects;
drop policy if exists site_assets_admin_insert on storage.objects;
drop policy if exists site_assets_admin_update on storage.objects;
drop policy if exists site_assets_read on storage.objects;
drop policy if exists timetables_read on storage.objects;
drop policy if exists timetables_super_insert on storage.objects;
drop policy if exists timetables_super_update on storage.objects;
drop policy if exists timetables_super_delete on storage.objects;
create policy site_assets_read on storage.objects for select to anon,authenticated using (bucket_id='site-assets');
create policy site_assets_primary_insert on storage.objects for insert to authenticated with check (bucket_id='site-assets' and public.is_super());
create policy site_assets_primary_update on storage.objects for update to authenticated using (bucket_id='site-assets' and public.is_super()) with check (bucket_id='site-assets' and public.is_super());
create policy site_assets_primary_delete on storage.objects for delete to authenticated using (bucket_id='site-assets' and public.is_super());
drop policy if exists timetable_objects_staff_read on storage.objects;
drop policy if exists timetables_read on storage.objects;
drop policy if exists timetables_super_insert on storage.objects;
drop policy if exists timetables_super_update on storage.objects;
drop policy if exists timetables_super_delete on storage.objects;
drop policy if exists timetable_objects_primary_insert on storage.objects;
drop policy if exists timetable_objects_primary_update on storage.objects;
drop policy if exists timetable_objects_primary_delete on storage.objects;
create policy timetable_objects_staff_read on storage.objects for select to authenticated using (bucket_id='timetables' and auth.uid() is not null);
create policy timetable_objects_primary_insert on storage.objects for insert to authenticated with check (bucket_id='timetables' and public.is_super());
create policy timetable_objects_primary_update on storage.objects for update to authenticated using (bucket_id='timetables' and public.is_super()) with check (bucket_id='timetables' and public.is_super());
create policy timetable_objects_primary_delete on storage.objects for delete to authenticated using (bucket_id='timetables' and public.is_super());

insert into storage.buckets(id,name,public) values('attendance-photos','attendance-photos',false)
on conflict(id) do update set public=false;
drop policy if exists attendance_photos_owner_admin_read on storage.objects;
drop policy if exists attendance_photos_owner_insert on storage.objects;
create policy attendance_photos_owner_admin_read on storage.objects for select to authenticated using (
  bucket_id='attendance-photos' and (public.is_admin() or (storage.foldername(name))[1]=auth.uid()::text)
);
create policy attendance_photos_owner_insert on storage.objects for insert to authenticated with check (
  bucket_id='attendance-photos' and (storage.foldername(name))[1]=auth.uid()::text
);

insert into storage.buckets(id,name,public) values('teacher-faces','teacher-faces',false)
on conflict(id) do update set public=false;
drop policy if exists teacher_face_objects_owner_admin_read on storage.objects;
drop policy if exists teacher_face_objects_owner_insert on storage.objects;
create policy teacher_face_objects_owner_admin_read on storage.objects for select to authenticated using (
  bucket_id='teacher-faces' and (public.is_admin() or (storage.foldername(name))[1]=auth.uid()::text)
);
create policy teacher_face_objects_owner_insert on storage.objects for insert to authenticated with check (
  bucket_id='teacher-faces' and (storage.foldername(name))[1]=auth.uid()::text
);

-- Remove default/public grants on private records, then explicitly expose only the website config.
revoke all on public.admins,public.teachers,public.teacher_attendance,public.teacher_attendance_logs,
  public.teacher_face_templates,public.site_settings_logs,public.admin_invites,public.timetables,
  public.timetable_entries,public.notifications from anon;

commit;

-- IMPORTANT BEFORE ATTENDANCE: enter the verified school's numeric school_lat and school_lng
-- in Admin > Site Setting and enable the geofence. The guard intentionally fails closed while
-- coordinates are NULL. Never guess these coordinates or set a broad radius as a workaround.
-- Security boundary note: GPS and client-side face matching are not cryptographic proof. For
-- high-assurance deployment, move face matching + attendance submission to a JWT-verified Edge
-- Function with liveness checks and store attendance images in a private bucket with signed URLs.
