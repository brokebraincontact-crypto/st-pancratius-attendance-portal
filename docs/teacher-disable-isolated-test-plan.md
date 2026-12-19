# Teacher disable — isolated test and backup/restore rehearsal

**Review-only. No migration was run. Do not use the production project for this plan.**

## Safety gates

1. Identify the exact production project reference and create a separate disposable Supabase project or isolated branch that is not linked to Production. Use the same region only if policy requires it. Do not use `SUPABASE_SERVICE_ROLE_KEY` from Production in Preview.
2. Keep the Vercel preview environment variables separate from Production. For this visual preview, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` must be nonfunctional placeholder values. Do not configure the status endpoint's server-side service key until an isolated database copy and approved schema are ready.
3. Do not deploy or run `docs/teacher-disable-review-only.sql` through the Supabase migration CLI. It is a review artifact, not a migration. Have a second reviewer compare every table, policy, grant and helper function with the disposable restored schema first.
4. The SQL assumes existing `public.is_admin()` and `public.is_super()` helpers used by the checked-in security SQL. Verify the deployed definitions, ownership, `search_path`, RLS behavior and column-level grants before any review approval. The request's real identity mapping is mandatory: `teachers.id` is not the Auth UUID; use `teachers.user_id` for Auth and `teacher_attendance.teacher_id` for history.

## Backup and restore rehearsal (disposable copy only)

1. Record the source backup timestamp and project reference in the change ticket. Use Supabase's supported database backup/restore mechanism to restore into the disposable project. Do not export secrets into Git, Arena chat, logs, or deployment variables.
2. Before testing, compare row counts and representative checksums/IDs for `teachers`, `teacher_attendance`, `teacher_face_templates`, `admins`, and the relevant private Storage buckets. Confirm the copies are present in the disposable project and all required buckets are private.
3. Rehearse restoring that disposable backup into a second empty disposable project. Record elapsed time, warnings, bucket/object counts, and whether auth identities, storage objects, grants, triggers and RLS policies came across. Re-run the comparisons. If the rehearsal misses any history, photo, face template, Auth mapping, or policy, stop; there is no production approval path.
4. Create isolated test identities only after the restore rehearsal: one `is_super_admin=true` admin, one secondary admin, one active disposable teacher linked by `teachers.user_id` to its Auth UUID, and one separate disabled-test account. Use synthetic student/teacher data and non-production photos only.
5. Snapshot the isolated test teacher row, its `teacher_attendance` rows, `teacher_face_templates` row, relevant Storage objects and Auth ban state before each exercise. Keep an independent copy of those values for restore assertions.

## Test matrix

- **Wrong password:** primary admin supplies a wrong password. Expect HTTP 403, no status mutation, no audit row, no Auth ban and unchanged attendance/profile/photo/template counts.
- **Wrong role / direct RPC:** secondary admin route call returns 403. An authenticated client calls `apply_teacher_status_change` directly and is denied by function ACL. The authz table is unreadable/unwritable to anon/authenticated. No RPC can create authorization rows.
- **Expired/replayed/mismatched nonce:** in the disposable project call the server-only function with an expired, consumed, different actor, teacher, or action token. Each must fail without changing status. One valid server-issued token works only once.
- **Disable:** primary admin with correct password, reason 5–500 chars. Expect `teachers.is_disabled=true`, `disabled_at` and `disabled_reason` set, one audit entry, Auth banned, and no row/object deletion. `teacher_attendance` uses `teacher_id=teachers.id`; its history remains unchanged. Face photo, profile photo and face template remain unchanged.
- **New sign-in:** try the test teacher's password after disable. Supabase Auth should reject because the server route applied the long ban. Confirm the teacher-facing login error is safe and gives no sensitive detail.
- **Existing sessions:** keep a pre-disable access token and refresh token. Check the portal route guard redirects/signs out; test direct PostgREST reads/writes to teacher attendance/profile, Storage upload, object read, and signed URL creation. RLS and Storage must reject the disabled teacher even if a still-valid JWT exists. A previously issued signed URL remains usable until its short expiry; keep expirations short and don't mint new links after disable.
- **Retention:** compare pre/post snapshots, confirm no changes to history, profile, face data, or Storage objects. Confirm `public.attendance` was untouched (student attendance).
- **Reactivate:** primary admin rechecks password and enters a reason. Expect only `is_disabled=false`; preserve the previous `disabled_at` and `disabled_reason` as the last-disable details; audit a separate `reactivate` event. Restore Auth's pre-disable ban state (not blindly clearing a pre-existing ban). New login, RLS, Storage and the previously active teacher flows should succeed after refresh.
- **Hard delete guard:** call the old removal endpoint against the disposable teacher and confirm it is rejected by the database trigger. Do not use a real teacher. Verify that no API route still invokes delete on `public.teachers` or performs Storage cleanup for that account.
- **Regression:** check active teacher check-in/check-out, admin history/report pages, face verification, profile photo/profile edits, admins, student attendance isolation, realtime, and both photo buckets. Compare records before and after.

## Restore and stop conditions

If any test fails, restore the disposable project from the rehearsal snapshot and repeat the row/object/identity comparisons. Do not repair a production account during testing. Before production could ever be considered, require written school-owner approval, a fresh production backup, a successful restore rehearsal, a reviewed rollback plan and an explicitly scheduled change window. This request explicitly forbids production changes, so those steps are documentation only and must not be started here.
