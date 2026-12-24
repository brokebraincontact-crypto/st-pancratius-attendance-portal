"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { createPasswordResetClient } from "@/lib/passwordReset";
import { friendlyError } from "@/lib/utils";
import { Eye, EyeOff, Loader2 } from "lucide-react";

type Step = "checking" | "ready" | "invalid" | "done";

export default function ResetPasswordPage() {
  const client = useRef<ReturnType<typeof createPasswordResetClient> | null>(null);
  const [step, setStep] = useState<Step>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (client.current) return;
    client.current = createPasswordResetClient();

    const hash = new URLSearchParams(window.location.hash.slice(1));
    // Take the one-time tokens out of the address bar and browser history.
    window.history.replaceState(null, "", window.location.pathname);

    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    const session =
      access_token && refresh_token && hash.get("type") === "recovery"
        ? client.current.auth.setSession({ access_token, refresh_token })
        : Promise.reject(new Error("No reset link"));
    session.then(({ error: linkError }) => setStep(linkError ? "invalid" : "ready")).catch(() => setStep("invalid"));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Use at least 8 characters, with letters and numbers.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await client.current!.auth.updateUser({ password });
      if (updateError) throw updateError;
      // The reset session is finished; the teacher signs in normally, so the usual checks still run.
      await client.current!.auth.signOut({ scope: "local" });
      setStep("done");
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
      title="Choose a new password."
      description="Set a new password, then sign in to your account as usual."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-emerald mb-1.5">Reset password</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">
          {step === "done" ? "Password changed" : step === "invalid" ? "This link no longer works" : "Set a new password"}
        </h2>
      </div>

      {step === "checking" && (
        <p role="status" className="flex items-center gap-2 text-sm text-[#5C6F85]">
          <Loader2 size={18} className="animate-spin" /> Checking your link...
        </p>
      )}

      {step === "invalid" && (
        <>
          <p className="text-sm text-[#5C6F85] leading-relaxed">
            Reset links work once and expire after 1 hour. Ask for a new one and open the latest email.
          </p>
          <Link href="/auth/teacher/forgot-password" className="btn-primary w-full mt-6">
            Get a new link
          </Link>
        </>
      )}

      {step === "done" && (
        <>
          <p role="status" className="text-sm text-[#5C6F85] leading-relaxed">
            You can now sign in with your new password.
          </p>
          <Link href="/auth/teacher/login" className="btn-primary w-full mt-6">
            Sign in
          </Link>
        </>
      )}

      {step === "ready" && (
        <>
          {error && (
            <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="password">New password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  className="input pr-11"
                  aria-describedby="password-rule"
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
              <p id="password-rule" className="mt-1 text-xs text-[#7B8CA3]">
                At least 8 characters, with letters and numbers.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="confirm">Confirm new password</label>
              <input
                id="confirm"
                type={showPw ? "text" : "password"}
                required
                autoComplete="new-password"
                className="input"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading ? <Loader2 size={18} className="animate-spin" /> : null}
              {loading ? "Saving..." : "Save new password"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
