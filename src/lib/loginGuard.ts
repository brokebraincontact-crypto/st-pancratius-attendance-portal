import { supabase } from "./supabase";

const LOCK_MSG = "Too many attempts. Try again in 15 minutes.";

async function call(body: Record<string, unknown>, token?: string): Promise<{ locked?: boolean; retryAfterSeconds?: number }> {
  try {
    const res = await fetch("/api/auth/guard", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) return {};
    return (await res.json()) as { locked?: boolean };
  } catch {
    return {}; // fail open: the guard must never be able to lock people out by itself breaking
  }
}

// Drop-in replacement for supabase.auth.signInWithPassword with lockout + logging.
export async function guardedSignIn(email: string, password: string, captchaToken?: string) {
  const clean = email.trim();
  const lower = clean.toLowerCase();
  const pre = await call({ action: "check", email: lower });
  if (pre.locked) {
    return { data: { user: null, session: null }, error: new Error(LOCK_MSG) } as unknown as Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;
  }
  const result = await supabase.auth.signInWithPassword({ email: clean, password, options: { captchaToken } });
  if (result.error) {
    const post = await call({ action: "record", email: lower, success: false });
    if (post.locked) {
      return { data: { user: null, session: null }, error: new Error(LOCK_MSG) } as unknown as typeof result;
    }
    return result;
  }
  void call({ action: "record", email: lower, success: true }, result.data.session?.access_token);
  return result;
}
