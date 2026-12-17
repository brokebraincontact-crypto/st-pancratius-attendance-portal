import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb, clientInfo, logSecurity } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MIN = 10, MAX_FAILS = 5, LOCK_MIN = 15, BLOCK_FAILS = 20;
const json = (b: Record<string, unknown>, s = 200) => NextResponse.json(b, { status: s, headers: { "Cache-Control": "no-store" } });
const isEmail = (v: string) => /^[^\s@<>"']{1,64}@[^\s@<>"']{1,255}\.[^\s@<>"']{2,}$/.test(v);

// Login guard: lockout (5 failures / 10 min per email or IP -> 15 min), IP auto-block
// (20 failures / hour), and a security log of every sign-in. Fails OPEN if the server is
// not configured, so a missing env var can never lock the school out of its own portal.
export async function POST(req: Request) {
  const { ip, ua } = clientInfo(req);
  let db: SupabaseClient;
  try { db = adminDb(); } catch { return json({ locked: false, degraded: true }); }

  const body = (await req.json().catch(() => ({}))) as { action?: string; email?: string; success?: boolean };
  const email = String(body.email || "").trim().toLowerCase();
  if (!isEmail(email)) return json({ locked: false });
  const now = Date.now();

  async function lockState() {
    const { data: block } = await db.from("ip_blocks").select("blocked_until").eq("ip", ip).gt("blocked_until", new Date().toISOString()).maybeSingle();
    if (block) return Math.ceil((new Date(block.blocked_until).getTime() - now) / 1000);
    const since = new Date(now - WINDOW_MIN * 60000).toISOString();
    for (const col of ["email", "ip"] as const) {
      const { data: rows } = await db.from("login_attempts").select("created_at,success").eq(col, col === "email" ? email : ip).gte("created_at", since).order("created_at", { ascending: false }).limit(50);
      let fails = 0, last = 0;
      for (const r of rows || []) { if (r.success) break; fails++; last = last || new Date(r.created_at).getTime(); }
      if (fails >= MAX_FAILS) {
        const left = Math.ceil((last + LOCK_MIN * 60000 - now) / 1000);
        if (left > 0) return left;
      }
    }
    return 0;
  }

  if (body.action === "check") {
    const left = await lockState();
    return json(left > 0 ? { locked: true, retryAfterSeconds: left } : { locked: false });
  }

  if (body.action === "record") {
    if (body.success) {
      // Only a real session may record a success (otherwise anyone could clear a lockout).
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      const { data } = token ? await db.auth.getUser(token) : { data: { user: null } };
      if (!data.user || (data.user.email || "").toLowerCase() !== email) return json({ ok: false }, 401);
      const { data: prior } = await db.from("login_attempts").select("ip").eq("email", email).eq("success", true).limit(200);
      const knownIp = (prior || []).some((p) => p.ip === ip);
      await db.from("login_attempts").insert({ email, ip, success: true });
      await logSecurity(db, { event: "login_success", actorUserId: data.user.id, actorEmail: email, ip, ua });
      if (prior && prior.length > 0 && !knownIp) {
        await logSecurity(db, { event: "new_device_or_location_login", severity: "alert", actorUserId: data.user.id, actorEmail: email, ip, ua, details: { note: "First successful sign-in from this IP address" } });
      }
      return json({ ok: true });
    }

    await db.from("login_attempts").insert({ email, ip, success: false });
    await logSecurity(db, { event: "login_failed", severity: "warn", actorEmail: email, ip, ua });
    const sinceHour = new Date(now - 3600000).toISOString();
    const { count: hourFails } = await db.from("login_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).eq("success", false).gte("created_at", sinceHour);
    if ((hourFails ?? 0) >= BLOCK_FAILS) {
      await db.from("ip_blocks").upsert({ ip, blocked_until: new Date(now + 24 * 3600000).toISOString(), reason: `${hourFails} failed logins in 1 hour` });
      await logSecurity(db, { event: "ip_auto_blocked", severity: "alert", actorEmail: email, ip, ua, details: { failures_last_hour: hourFails } });
    } else {
      const since10 = new Date(now - WINDOW_MIN * 60000).toISOString();
      const { count: tenFails } = await db.from("login_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).eq("success", false).gte("created_at", since10);
      if ((tenFails ?? 0) === MAX_FAILS) await logSecurity(db, { event: "suspicious_login_attempts", severity: "alert", actorEmail: email, ip, ua, details: { failures_last_10_min: tenFails } });
    }
    const left = await lockState();
    return json(left > 0 ? { locked: true, retryAfterSeconds: left } : { locked: false });
  }
  return json({ locked: false });
}
