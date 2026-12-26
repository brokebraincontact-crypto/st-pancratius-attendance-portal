"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";
import { friendlyError } from "@/lib/utils";
import { Eye, EyeOff, Loader2 } from "lucide-react";

const DISABLED_MESSAGE = "This teacher account has been disabled by the administrator. Please contact the school admin.";

export default function TeacherLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("disabled") === "1") {
        setError(DISABLED_MESSAGE);
      }
      if (params.get("confirmed") === "1") {
        setNotice("Your email is confirmed. Sign in with your email and password.");
      }
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError?.code === "user_banned") {
        setError(DISABLED_MESSAGE);
        return;
      }
      if (signInError) throw signInError;
      if (!data.user) throw new Error("Unable to sign in. Please try again.");

      // Check role
      const { data: profile, error: profileError } = await supabase.rpc("my_profile");
      if (profileError) throw profileError;

      let role = (profile as { role?: string } | null)?.role;

      // If no profile, attempt to claim (in case metadata was set but claim didn't run)
      if (!role) {
        await supabase.rpc("claim_profile");
        const { data: profile2 } = await supabase.rpc("my_profile");
        role = (profile2 as { role?: string } | null)?.role;
      }

      if (role === "admin" || role === "secondary_admin" || role === "super_admin") {
        await supabase.auth.signOut();
        setError("This is an admin account. Please use the Admin sign-in page instead.");
        return;
      }

      if (role !== "teacher") {
        await supabase.auth.signOut();
        setError("No teacher account was found for this email. Please create a teacher account first, or contact the school administrator.");
        return;
      }

      // Block disabled teachers
      const { data: t } = await supabase
        .from("teachers")
        .select("is_disabled")
        .eq("user_id", data.user.id)
        .maybeSingle();
      if (t && (t as { is_disabled?: boolean }).is_disabled) {
        await supabase.auth.signOut();
        setError(DISABLED_MESSAGE);
        return;
      }

      router.push("/teacher");
      router.refresh();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      side="teacher"
      eyebrow="Teacher Portal"
      title="Welcome back."
      description="Sign in to mark your attendance, manage your profile, and keep track of your records."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-emerald mb-1.5">Teacher sign-in</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">Sign in to your account</h2>
        <p className="mt-1.5 text-sm text-[#5C6F85]">
          Don&apos;t have an account?{" "}
          <Link href="/auth/teacher/register" className="text-emerald font-medium hover:underline">
            Create one
          </Link>
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-[#3DD6A3]/40 bg-[#3DD6A3]/10 px-4 py-3 text-sm text-[#7BE8C3]"
        >
          {notice}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPw ? "text" : "password"}
              required
              autoComplete="current-password"
              className="input pr-11"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
          <Link
            href="/auth/teacher/forgot-password"
            className="mt-2 inline-block text-sm text-emerald font-medium hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-xs text-[#7B8CA3] leading-relaxed">
        By signing in, you confirm you are a staff member of St Pancratius Secondary School, Ebe.
      </p>
    </AuthShell>
  );
}
