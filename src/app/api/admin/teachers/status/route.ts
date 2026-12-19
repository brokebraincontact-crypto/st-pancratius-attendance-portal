import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StatusAction = "disable" | "reactivate";

function clients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !serviceRole || /placeholder/i.test(`${url} ${anon} ${serviceRole}`)) return null;
  return {
    publicClient: createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } }),
    adminClient: createClient(url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return fail("Sign in again before changing a teacher account.", 401);
  const configured = clients();
  if (!configured) return fail("Teacher status actions are unavailable until the isolated preview backend is configured.", 503);

  let payload: { teacherId?: unknown; action?: unknown; password?: unknown; reason?: unknown };
  try { payload = await request.json(); } catch { return fail("Invalid request body.", 400); }
  const { teacherId, action, password, reason } = payload;
  if (typeof teacherId !== "string" || !/^[0-9a-f-]{36}$/i.test(teacherId) || !["disable", "reactivate"].includes(String(action))) {
    return fail("Invalid teacher status request.", 400);
  }
  if (typeof password !== "string" || password.length < 1 || password.length > 1024) return fail("Enter your password to confirm this action.", 400);
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 500) return fail("Enter a reason between 5 and 500 characters.", 400);

  const { publicClient, adminClient } = configured;
  const { data: session, error: sessionError } = await publicClient.auth.getUser(bearer);
  const user = session.user;
  if (sessionError || !user?.email) return fail("Your session could not be verified.", 401);

  const { data: admin, error: adminError } = await adminClient.from("admins")
    .select("id,user_id,email,is_super_admin")
    .eq("user_id", user.id).maybeSingle();
  if (adminError || !admin || admin.is_super_admin !== true || admin.email?.toLowerCase() !== user.email.toLowerCase()) {
    return fail("Only the verified primary administrator may change teacher status.", 403);
  }

  // Re-check the password without changing the browser's existing session.
  const { data: reauthenticated, error: passwordError } = await publicClient.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (passwordError || reauthenticated.user?.id !== user.id) return fail("Password verification failed.", 403);

  const statusAction = action as StatusAction;
  const trimmedReason = reason.trim();
  const { data: teacher, error: teacherError } = await adminClient.from("teachers")
    .select("id,user_id,is_disabled")
    .eq("id", teacherId).maybeSingle();
  if (teacherError || !teacher) return fail("Teacher record not found.", 404);
  if (!teacher.user_id) return fail("This teacher has no linked Auth user; ask the database administrator to review the account mapping.", 409);
  if (teacher.user_id === user.id) return fail("The primary administrator cannot change their own linked teacher record.", 400);
  if (statusAction === "disable" && teacher.is_disabled === true) return fail("This teacher is already disabled.", 409);
  if (statusAction === "reactivate" && teacher.is_disabled !== true) return fail("This teacher is not disabled.", 409);

  // A nonce is generated only after verified re-authentication and is stored hashed. The SQL
  // function consumes it and changes status + audit in one transaction. Authenticated RPC
  // callers have no EXECUTE grant and cannot create status authorizations.
  const { data: authUserResult, error: authUserError } = await adminClient.auth.admin.getUserById(teacher.user_id);
  if (authUserError || !authUserResult.user) return fail("Linked Auth user could not be verified.", 502);
  const currentBanUntil = authUserResult.user.banned_until ?? null;
  let authBanApplied = false;
  let priorBanUntil: string | null = null;
  if (statusAction === "disable") {
    const isAlreadyBanned = !!currentBanUntil && Date.parse(currentBanUntil) > Date.now();
    authBanApplied = !isAlreadyBanned;
    priorBanUntil = isAlreadyBanned ? currentBanUntil : null;
  } else {
    const { data: lastDisable, error: auditReadError } = await adminClient.from("teacher_status_audit")
      .select("auth_ban_applied,prior_banned_until")
      .eq("teacher_id", teacher.id).eq("action", "disable")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (auditReadError || !lastDisable) return fail("The disable audit record is missing; preserve the Auth ban and request a manual review.", 409);
    authBanApplied = lastDisable.auth_ban_applied === true;
    priorBanUntil = lastDisable.prior_banned_until ?? null;
    if (authBanApplied) {
      const priorStillActive = !!priorBanUntil && Date.parse(priorBanUntil) > Date.now();
      const restoreDuration = priorStillActive
        ? `${Math.max(1, Math.ceil((Date.parse(priorBanUntil!) - Date.now()) / 1000))}s`
        : "none";
      const { error } = await adminClient.auth.admin.updateUserById(teacher.user_id, { ban_duration: restoreDuration });
      if (error) return fail("Could not restore the teacher's prior Auth state. The teacher remains disabled in the database.", 502);
    }
  }

  // The raw nonce is generated only after verified re-authentication; only its hash is persisted.
  const nonce = randomBytes(32).toString("base64url");
  const nonceHash = createHash("sha256").update(nonce).digest("hex");
  const expiresAt = new Date(Date.now() + 30_000).toISOString();
  const { error: insertError } = await adminClient.from("teacher_status_authorizations").insert({
    token_hash: nonceHash,
    actor_user_id: user.id,
    teacher_id: teacher.id,
    action: statusAction,
    expires_at: expiresAt,
    auth_ban_applied: authBanApplied,
    prior_banned_until: priorBanUntil,
  });
  if (insertError) return fail("Status authorization could not be prepared. Confirm the review-only database change is installed on this isolated preview.", 503);

  const { error: rpcError } = await adminClient.rpc("apply_teacher_status_change", {
    p_token_hash: nonceHash,
    p_actor_user_id: user.id,
    p_teacher_id: teacher.id,
    p_action: statusAction,
    p_reason: trimmedReason,
  });
  if (rpcError) return fail("Status change was rejected. No teacher data was deleted; check the review-only SQL setup.", 409);

  if (statusAction === "disable") {
    const { error } = await adminClient.auth.admin.updateUserById(teacher.user_id, { ban_duration: "876000h" });
    if (error) {
      // RLS, server request guards and storage policies still reject a disabled teacher even if
      // Supabase Auth could not apply the additional sign-in ban.
      return NextResponse.json({ warning: "Teacher disabled and data retained, but Auth did not apply the additional sign-in ban. Review the Auth user in the isolated project." }, { status: 200 });
    }
  }
  return NextResponse.json({ ok: true, action: statusAction });
}
