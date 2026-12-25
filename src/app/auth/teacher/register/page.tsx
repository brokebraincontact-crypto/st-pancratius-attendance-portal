"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AuthShell } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";
import { friendlyError } from "@/lib/utils";
import { Eye, EyeOff, Loader2 } from "lucide-react";

export default function TeacherRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    subjects: "",
    streams: "",
    address: "",
    password: "",
    confirm: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirectTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (redirectTimer.current) window.clearTimeout(redirectTimer.current);
    },
    []
  );

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const email = form.email.trim().toLowerCase();
      const meta = {
        role: "teacher",
        full_name: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        subjects: form.subjects.trim(),
        subject: form.subjects.split(",")[0]?.trim() || "",
        streams: form.streams.trim(),
        class_name: form.streams.trim(),
      };

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: { data: meta },
      });
      if (signUpError) throw signUpError;

      if (!data.user) {
        throw new Error("Could not create your account. Please try again.");
      }

      // If identities is empty, the email already exists
      if (data.user.identities && data.user.identities.length === 0) {
        throw new Error("An account with this email already exists. Please sign in instead.");
      }

      // If session exists (autoconfirm on), claim profile and go
      if (data.session) {
        const { error: claimErr } = await supabase.rpc("claim_profile");
        if (claimErr) {
          // Don't block the user if claim fails; they can still be linked later
          console.warn("claim_profile error:", claimErr.message);
        }
        router.push("/teacher");
        router.refresh();
        return;
      }

      // No session: the email has to be confirmed before the teacher can sign in.
      toast.success("Account created! Please check your email to confirm your account, then sign in.");
      redirectTimer.current = window.setTimeout(() => router.push("/auth/teacher/login"), 2500);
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
      title="Create your account."
      description="Join the staff portal to mark attendance, manage your profile, and stay connected."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-emerald mb-1.5">Teacher registration</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">Set up your teacher account</h2>
        <p className="mt-1.5 text-sm text-[#5C6F85]">
          Already have an account?{" "}
          <Link href="/auth/teacher/login" className="text-emerald font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            required
            className="input"
            placeholder="e.g. Chidinma Okafor"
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
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="phone">Phone number</label>
            <input
              id="phone"
              type="tel"
              className="input"
              placeholder="e.g. 08012345678"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="address">Location (address)</label>
            <input
              id="address"
              className="input"
              placeholder="e.g. Ebe, Enugu"
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="subjects">Subject(s)</label>
          <input
            id="subjects"
            className="input"
            placeholder="e.g. Mathematics, Further Mathematics"
            value={form.subjects}
            onChange={(e) => set("subjects", e.target.value)}
          />
          <p className="mt-1 text-xs text-[#7B8CA3]">Separate multiple subjects with commas.</p>
        </div>
        <div>
          <label className="label" htmlFor="streams">Classes / streams you teach</label>
          <input
            id="streams"
            className="input"
            placeholder="e.g. JSS2A, SS1B, SS3A"
            value={form.streams}
            onChange={(e) => set("streams", e.target.value)}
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
                placeholder="At least 6 characters"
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

        <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? "Creating account..." : "Create teacher account"}
        </button>
      </form>

      <p className="mt-6 text-xs text-[#7B8CA3] leading-relaxed">
        Your account is for staff use only. Admin access is separate and controlled by the school administrator.
      </p>
    </AuthShell>
  );
}
