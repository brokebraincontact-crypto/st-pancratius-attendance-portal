"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { createPasswordResetClient } from "@/lib/passwordReset";
import { friendlyError } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSentTo(null);
    setLoading(true);
    try {
      const address = email.trim().toLowerCase();
      const { error: resetError } = await createPasswordResetClient().auth.resetPasswordForEmail(address, {
        redirectTo: `${window.location.origin}/auth/teacher/reset-password`,
      });
      if (resetError?.code === "over_email_send_rate_limit" || resetError?.code === "over_request_rate_limit") {
        setError("Too many emails were requested just now. Please wait a few minutes and try again.");
        return;
      }
      if (resetError) throw resetError;
      setSentTo(address);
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
      title="Reset your password."
      description="We will email you a link to choose a new password."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-emerald mb-1.5">Forgot password</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">Get a reset link</h2>
        <p className="mt-1.5 text-sm text-[#5C6F85]">
          Remembered it?{" "}
          <Link href="/auth/teacher/login" className="text-emerald font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      {error && (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {sentTo && (
        <div role="status" className="mb-5 rounded-xl border border-[#3DD6A3]/40 bg-[#3DD6A3]/10 px-4 py-3 text-sm text-[#7BE8C3]">
          If {sentTo} has an account, a reset link is on its way. It works once and expires in 1 hour. Check your spam
          folder too.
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
        <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? "Sending..." : "Email me a reset link"}
        </button>
      </form>
    </AuthShell>
  );
}
