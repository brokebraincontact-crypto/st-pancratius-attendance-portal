# Existing St Pancratius portal update

## Supabase migration

Run `supabase/migrations/20261214_2027_portal_security.sql` in the existing Supabase project SQL Editor. It preserves existing auth users/passwords, keeps `brokebraincontact@gmail.com` as the primary `super_admin` row, tightens RLS, adds profile/invite fields and indexes, and creates private Storage buckets for timetable files, attendance photos, and new attendance-face captures.

**Before allowing attendance:** use Site Setting while physically at school to save verified latitude/longitude and a sensible geofence radius. Location enforcement is mandatory; attendance fails closed when coordinates are missing or when the teacher is outside the database-configured radius. The migration intentionally does not guess the school's coordinates. Keep the radius narrow and test with a teacher account inside and outside the fence.

The SQL migration has not been run against production. Review/backup the existing Supabase database first, then run it once. Existing face-template files already stored in the public `avatars` bucket are not copied by SQL; new face captures use the private `teacher-faces` bucket. Migrate old face images to private storage and update their paths if you need to remove their previous public URLs.

### Disable / Remove teacher

Run `supabase/migrations/20261223_teacher_disable_remove.sql` once, after the file above. Until it is run, the Disable and Remove buttons say so and change nothing. It keeps attendance rows when a teacher is removed, adds the account log, and adds the functions behind the buttons. Only the primary administrator can use them.

## Email (Supabase Auth)

Confirmation and password-reset emails are sent by Supabase through custom SMTP. Supabase's built-in mailer allows 2 emails an hour and only delivers to members of the Supabase team, so it cannot be used for teachers.

- Authentication > Emails > SMTP Settings: host `smtp.gmail.com`, port `465`, username and sender = the school's Gmail address, password = a Google app password. The app password is stored only in Supabase, never in this repository or in Vercel.
- Changing the Google account password cancels the app password. Create a new one and paste it into the same page.
- Authentication > Rate Limits: raise "Rate limit for sending emails" before inviting many teachers. Personal Gmail stops at about 500 emails a day.
- Authentication > URL Configuration: Site URL must be `https://st-pancratius-attendance-portal.vercel.app`, or the links in the emails open the wrong address.

Supabase builds every email link as `https://<site url>/verify?token=…&type=signup|recovery&redirect_to=…`. `next.config.mjs` rewrites `/verify` and `/auth/v1/verify` to `src/app/auth/confirm/page.tsx`, which confirms the account with Supabase and then sends the teacher to the sign-in page. A reset link is handed to `/auth/teacher/reset-password` as a one-time session, so the reset page works in any browser or device.

If the school buys a domain, verify it in Resend and change only the SMTP settings (`smtp.resend.com`, port `465`, username `resend`, password = API key).

## Vercel

Deploy this same repository/branch to the existing Vercel project. Keep the existing project URL and set the existing Supabase environment variables for Production, Preview, and Development:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only, used by `src/app/api/admin/remove-teacher/route.ts`)

No service-role key belongs in browser-exposed `NEXT_PUBLIC_*` variables. The UI preserves the existing login routes. Admin invitees use their own email/password through `/auth/admin/register?invite=...`.

## Files changed

- `.gitignore`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `next-env.d.ts`, `tsconfig.json` (existing `next.config.mjs` remains unchanged)
- `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`
- `src/components/DashboardShell.tsx`, `src/components/DashboardBanner.tsx`
- `src/lib/types.ts`, `src/lib/useAuth.ts`
- `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/attendance/page.tsx`, `src/app/admin/settings/page.tsx`, `src/app/admin/teachers/page.tsx`
- New: `src/app/admin/profile/page.tsx`, `src/app/admin/timetable/page.tsx`, `src/app/admin/invite/page.tsx`
- `src/app/teacher/layout.tsx`, `src/app/teacher/page.tsx`, `src/app/teacher/profile/page.tsx`, `src/app/teacher/attendance/page.tsx`
- New: `src/app/teacher/timetable/page.tsx`
- New SQL: `supabase/migrations/20261214_2027_portal_security.sql`
