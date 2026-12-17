import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb, anonDb, clientInfo, HttpError, logSecurity, requireSuperAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FAIL = "Could not remove teacher. Try again.";
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const { ip, ua } = clientInfo(req);
  let db: SupabaseClient;
  try { db = adminDb(); } catch { return json({ ok: false, error: FAIL }, 500); }

  try {
    const admin = await requireSuperAdmin(req, db);

    const body = (await req.json().catch(() => ({}))) as { teacherId?: string; adminPassword?: string };
    const teacherId = String(body.teacherId || "");
    const password = String(body.adminPassword || "");
    if (!/^[0-9a-fA-F-]{36}$/.test(teacherId) || !password) throw new HttpError(400, "bad_request");

    const { data: teacher } = await db.from("teachers").select("id,user_id,email,full_name").eq("id", teacherId).maybeSingle();
    if (!teacher) throw new HttpError(404, "not_found");

    // An admin can never remove themselves.
    if (teacher.user_id === admin.user.id || (teacher.email || "").toLowerCase() === admin.email) throw new HttpError(400, "self");

    // Throttle password re-checks: 5 failures / 10 minutes per admin.
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count: bad } = await db.from("security_logs").select("id", { count: "exact", head: true })
      .eq("event", "teacher_remove_bad_password").eq("actor_user_id", admin.user.id).gte("created_at", since);
    if ((bad ?? 0) >= 5) throw new HttpError(429, "locked");

    // Re-authenticate the admin with a throwaway client (does not touch the real session).
    const { error: pwErr } = await anonDb().auth.signInWithPassword({ email: admin.email, password });
    if (pwErr) {
      await logSecurity(db, { event: "teacher_remove_bad_password", severity: "warn", actorUserId: admin.user.id, actorEmail: admin.email, target: teacher.email, ip, ua });
      throw new HttpError(403, "bad_password");
    }

    const who = teacher.full_name || teacher.email;
    let uid: string | null = teacher.user_id;
    if (!uid && teacher.email) {
      const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
      uid = list?.users.find((u) => (u.email || "").toLowerCase() === teacher.email.toLowerCase())?.id ?? null;
    }

    // 1) Block sign-in first (reversible). If this fails, nothing has changed.
    if (uid) {
      const { error } = await db.auth.admin.updateUserById(uid, { ban_duration: "876000h" });
      if (error) throw new HttpError(500, "ban_failed");
    }

    // 2) Delete the teacher's records in ONE database transaction.
    const { data: removed, error: rpcErr } = await db.rpc("remove_teacher_records", { p_teacher_id: teacher.id });
    if (rpcErr) {
      if (uid) await db.auth.admin.updateUserById(uid, { ban_duration: "none" }); // roll back
      await logSecurity(db, { event: "teacher_remove_failed", severity: "warn", actorUserId: admin.user.id, actorEmail: admin.email, target: teacher.email, ip, ua, details: { reason: rpcErr.message } });
      throw new HttpError(500, "db_failed");
    }

    // 3) Best-effort cleanup of the teacher's stored pictures.
    if (uid) {
      for (const bucket of ["avatars", "teacher-faces"]) {
        try {
          const { data: files } = await db.storage.from(bucket).list(uid, { limit: 100 });
          if (files?.length) await db.storage.from(bucket).remove(files.map((f) => `${uid}/${f.name}`));
        } catch { /* ignore */ }
      }
    }

    // 4) Delete the login. Already banned, so a failure here cannot let them sign in.
    let authCleanup: "done" | "pending" = "done";
    if (uid) {
      const { error } = await db.auth.admin.deleteUser(uid);
      if (error) authCleanup = "pending";
    }

    const when = new Date().toISOString();
    await logSecurity(db, {
      event: "teacher_removed", severity: "warn", actorUserId: admin.user.id, actorEmail: admin.email, target: teacher.email, ip, ua,
      details: { message: `Admin ${admin.name} removed teacher ${who} (${teacher.email}) on ${when} ${ip}`, removed, authCleanup },
    });
    return json({ ok: true, authCleanup });
  } catch (e) {
    if (e instanceof HttpError) {
      const msg: Record<string, string> = { bad_password: "Incorrect admin password.", locked: "Too many attempts. Try again in 15 minutes.", self: "You cannot remove your own account.", forbidden: "Only the primary administrator can remove teachers.", unauthenticated: "Please sign in again." };
      return json({ ok: false, code: e.code, error: msg[e.code] || FAIL }, e.status);
    }
    return json({ ok: false, error: FAIL }, 500);
  }
}
