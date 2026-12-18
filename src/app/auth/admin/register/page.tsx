"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";
import { passwordProblem, cleanText, cleanPhone } from "@/lib/security";
import { PasswordMeter } from "@/components/PasswordMeter";
import { friendlyError } from "@/lib/utils";
import { Eye, EyeOff, Loader2, Shield } from "lucide-react";

export default function AdminRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    inviteCode: "",
    password: "",
    confirm: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("invite");
    if (code) setForm((current) => ({ ...current, inviteCode: code }));
  }, []);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const pwProblem = passwordProblem(form.password);
    if (pwProblem) {
      setError(pwProblem);
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    // Invite code is required for invited admins. The pre-registered primary administrator
    // can set up their account without a code (verified server-side via admins table).

    setLoading(true);
    try {
      const email = form.email.trim().toLowerCase();
      const inviteCode = form.inviteCode.trim();

      // Try to sign up first
      const signUpRes = await supabase.auth.signUp({
        email,
        password: form.password,
        options: {
          data: {
            full_name: cleanText(form.fullName, 120),
            role: "admin", // not used by claim_profile but harmless
          },
        },
      });
      let data = signUpRes.data;
      const signUpError = signUpRes.error;

      // If user already exists, try signing in
      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email,
            password: form.password,
          });
          if (signInErr) throw signInErr;
          data = signInData;
        } else {
          throw signUpError;
        }
      }

      // If we got a user but no session (shouldn't happen with autoconfirm), try sign in
      if (data.user && !data.session) {
        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password: form.password,
        });
        if (signInErr) {
          setInfo("Your account was created. Please confirm your email, then sign in and use your invite code.");
          return;
        }
        data = signInData;
      }

      if (!data.session) {
        throw new Error("Could not sign in after creating the account. Please try signing in from the admin login page.");
      }

      // If an invite code was provided, try to accept it
      if (inviteCode) {
        const { data: result, error: inviteErr } = await supabase.rpc("accept_admin_invite", {
          p_code: inviteCode,
        });
        if (inviteErr) throw inviteErr;

        if (result !== "ok") {
          // Before failing, check if this user is already an authorised admin (e.g. primary administrator bootstrap)
          const { data: profile } = await supabase.rpc("my_profile");
          const role = (profile as { role?: string } | null)?.role;
          if (role === "admin" || role === "secondary_admin" || role === "super_admin") {
            router.push("/admin");
            router.refresh();
            return;
          }
          await supabase.auth.signOut();
          setError("The invite code is invalid, expired, or does not match this email address. Please check with the primary administrator.");
          return;
        }
      }

      // Verify the user is actually an admin
      const { data: profile } = await supabase.rpc("my_profile");
      const role = (profile as { role?: string } | null)?.role;
      if (role !== "admin" && role !== "secondary_admin" && role !== "super_admin") {
        await supabase.auth.signOut();
        setError("No admin account was found for this email. Admin access requires a valid invite from the primary administrator.");
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      side="admin"
      eyebrow="Admin Portal"
      title="Authorised access only."
      description="Admin accounts are created by invitation from the school's primary administrator. You will need a valid invite code."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-[#B8892E] mb-1.5">Admin setup</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">Redeem your admin invite</h2>
        <p className="mt-1.5 text-sm text-[#5C6F85]">
          Already an admin?{" "}
          <Link href="/auth/admin/login" className="text-[#B8892E] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <Shield size={18} className="flex-shrink-0 mt-0.5" />
        <p>Invited admins need an invite code from the primary administrator. Teacher accounts cannot be used here.</p>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {info && (
        <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
          {info}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            required
            className="input"
            placeholder="Your full name"
            value={form.fullName}
            onChange={(e) => set("fullName", e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            className="input"
            placeholder="The email that received the invite"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="inviteCode">Invite code <span className="text-[#8A9AB0] font-normal">(required for invited admins)</span></label>
          <input
            id="inviteCode"
            className="input tracking-[0.2em] font-mono"
            placeholder="6-digit code (if you were invited)"
            value={form.inviteCode}
            onChange={(e) => set("inviteCode", e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPw ? "text" : "password"}
                required
                autoComplete="new-password"
                className="input pr-11"
                placeholder="Create a password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7B8CA3] hover:text-[#1A2433]"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <PasswordMeter value={form.password} />
            <label className="label" htmlFor="confirm">Confirm password</label>
            <input
              id="confirm"
              type={showPw ? "text" : "password"}
              required
              autoComplete="new-password"
              className="input"
              placeholder="Re-enter password"
              value={form.confirm}
              onChange={(e) => set("confirm", e.target.value)}
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-gold w-full mt-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? "Verifying invite..." : "Create admin account"}
        </button>
      </form>

      <p className="mt-6 text-xs text-[#7B8CA3] leading-relaxed">
        If you don&apos;t have an invite code, contact the school primary administrator.
      </p>
    </AuthShell>
  );
}
