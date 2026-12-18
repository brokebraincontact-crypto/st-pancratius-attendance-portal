import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

// Server-only helpers. SUPABASE_SERVICE_ROLE_KEY must NEVER be a NEXT_PUBLIC_ variable.
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function adminDb(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!URL_ || !key) throw new Error("server_env_missing");
  return createClient(URL_, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function anonDb(): SupabaseClient {
  if (!URL_ || !ANON) throw new Error("server_env_missing");
  return createClient(URL_, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function clientInfo(req: Request) {
  const fwd = req.headers.get("x-forwarded-for") || "";
  const ip = (fwd.split(",")[0] || req.headers.get("x-real-ip") || "unknown").trim().slice(0, 64);
  const ua = (req.headers.get("user-agent") || "").slice(0, 300);
  return { ip, ua };
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message || code);
  }
}

export type VerifiedAdmin = { user: User; email: string; name: string; role: string };

// Verifies the caller's access token and loads their admin row with the service role.
// Roles are checked on the server (not by hiding a button). Only the primary
// administrator (super_admin) may remove teachers.
export async function requireSuperAdmin(req: Request, db: SupabaseClient): Promise<VerifiedAdmin> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new HttpError(401, "unauthenticated");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "unauthenticated");
  const user = data.user;
  const email = (user.email || "").toLowerCase();
  const { data: row } = await db
    .from("admins")
    .select("email,full_name,role,is_super_admin,user_id")
    .or(`user_id.eq.${user.id},email.ilike.${email}`)
    .limit(1)
    .maybeSingle();
  if (!row) throw new HttpError(403, "forbidden");
  const isSuper = row.is_super_admin === true || row.role === "super_admin";
  if (!isSuper) throw new HttpError(403, "forbidden");
  return { user, email, name: row.full_name || email, role: row.role || "super_admin" };
}

export async function logSecurity(
  db: SupabaseClient,
  e: { event: string; severity?: "info" | "warn" | "alert"; actorUserId?: string | null; actorEmail?: string | null; target?: string | null; ip?: string; ua?: string; details?: Record<string, unknown> }
) {
  try {
    await db.from("security_logs").insert({
      event: e.event,
      severity: e.severity || "info",
      actor_user_id: e.actorUserId ?? null,
      actor_email: e.actorEmail ?? null,
      target: e.target ?? null,
      ip: e.ip ?? null,
      user_agent: e.ua ?? null,
      details: e.details ?? {},
    });
    const hook = process.env.SECURITY_ALERT_WEBHOOK_URL;
    if (hook && e.severity === "alert") {
      await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `Portal security alert: ${e.event}`, ...e }) }).catch(() => {});
    }
  } catch {
    /* logging must never break the request */
  }
}
