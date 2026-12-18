"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";
import { guardedSignIn } from "@/lib/loginGuard";
import { friendlyError } from "@/lib/utils";
import { Eye, EyeOff, Loader2, Shield } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data, error: signInError } = await guardedSignIn(email, password);
      if (signInError) throw signInError;
      if (!data.user) throw new Error("Unable to sign in. Please try again.");
      router.prefetch("/admin");

      const { data: profile, error: profileError } = await supabase.rpc("my_profile");
      if (profileError) throw profileError;

      const role = (profile as { role?: string } | null)?.role;

      if (role === "teacher") {
        await supabase.auth.signOut();
        setError("This is a teacher account. Teachers cannot sign in to the Admin portal. Please use the Teacher sign-in page.");
        return;
      }

      if (role !== "admin" && role !== "secondary_admin" && role !== "super_admin") {
        await supabase.auth.signOut();
        setError("No admin account was found for this email. Admin access is by invitation only.");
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
      title="School oversight, in one place."
      description="Sign in to monitor attendance, review teacher records, and manage school settings."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-[#B8892E] mb-1.5">Admin sign-in</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">Sign in as administrator</h2>
        <p className="mt-1.5 text-sm text-[#5C6F85]">
          Have an admin invite code?{" "}
          <Link href="/auth/admin/register" className="text-[#B8892E] font-medium hover:underline">
            Set up admin access
          </Link>
        </p>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <Shield size={18} className="flex-shrink-0 mt-0.5" />
        <p>This portal is restricted to authorised school administrators only.</p>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Admin email address</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            className="input"
            placeholder="admin@example.com"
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
        </div>

        <button type="submit" disabled={loading} className="btn-gold w-full mt-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? "Signing in..." : "Sign in as admin"}
        </button>
      </form>

      <p className="mt-6 text-xs text-[#7B8CA3] leading-relaxed">
        Teacher accounts cannot be used to sign in here.
      </p>
    </AuthShell>
  );
}
