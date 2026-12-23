import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Permanently removes a teacher: login, profile and face templates. Attendance is kept.
// SUPABASE_SERVICE_ROLE_KEY is read only here, on the server. Never rename it to NEXT_PUBLIC_*.

const stateless = { auth: { persistSession: false, autoRefreshToken: false } };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) {
    console.error("remove-teacher: Supabase environment variables are missing");
    return fail(500, "Remove is not set up on this server yet. Nothing was removed.");
  }

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const body = (await req.json().catch(() => null)) as { teacherId?: unknown; password?: unknown } | null;
  const { teacherId, password } = body ?? {};
  if (!token) return fail(401, "Please sign in again.");
  if (typeof teacherId !== "string" || typeof password !== "string" || !teacherId || !password) {
    return fail(400, "Enter your admin password.");
  }

  // 1. Who is asking, and are they the primary administrator?
  const caller = createClient(url, anonKey, { ...stateless, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await caller.auth.getUser(token);
  if (!user?.email) return fail(401, "Please sign in again.");
  const { data: isPrimary, error: roleError } = await caller.rpc("is_super");
  if (roleError) {
    console.error("remove-teacher: role check failed", roleError);
    return fail(503, "Could not check your admin access. Nothing was removed.");
  }
  if (!isPrimary) return fail(403, "Only the primary administrator can remove teachers.");

  // 2. Check the admin's password with a separate client, so their own session is untouched.
  const passwordCheck = createClient(url, anonKey, stateless);
  const { error: passwordError } = await passwordCheck.auth.signInWithPassword({ email: user.email, password });
  if (passwordError) {
    if (passwordError.code === "invalid_credentials") return fail(403, "Incorrect admin password. Nothing was removed.");
    console.error("remove-teacher: password check failed", passwordError);
    return fail(503, "Could not check your password right now. Nothing was removed. Please try again shortly.");
  }
  await passwordCheck.auth.signOut({ scope: "local" });

  // 3. Remove everything in one database transaction.
  const server = createClient(url, serviceKey, stateless);
  const { data: loginIds, error: removeError } = await server.rpc("remove_teacher_account", {
    p_teacher_id: teacherId,
    p_admin_id: user.id,
  });
  if (removeError) {
    console.error("remove-teacher: removal failed", removeError);
    if (removeError.code === "PGRST202") return fail(503, "The database update for Remove has not been run yet. Nothing was removed.");
    // P0001 is a message written in our own SQL function, so it is safe to show.
    return fail(400, removeError.code === "P0001" ? `${removeError.message}. Nothing was removed.` : "Could not remove this teacher. Nothing was removed.");
  }

  // 4. Delete their profile and face pictures. Attendance photos stay with the attendance records.
  let photosDeleted = true;
  for (const loginId of (loginIds ?? []) as string[]) {
    for (const bucket of ["avatars", "teacher-faces"]) {
      const { data: files, error: listError } = await server.storage.from(bucket).list(loginId, { limit: 1000 });
      const paths = (files ?? []).map((file) => `${loginId}/${file.name}`);
      const { error: deleteError } = paths.length ? await server.storage.from(bucket).remove(paths) : { error: null };
      if (listError || deleteError) {
        console.error("remove-teacher: picture cleanup failed", bucket, loginId, listError ?? deleteError);
        photosDeleted = false;
      }
    }
  }
  return NextResponse.json({ ok: true, photosDeleted });
}
