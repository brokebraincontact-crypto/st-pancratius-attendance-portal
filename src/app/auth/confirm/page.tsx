"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { createAuthEmailClient } from "@/lib/authEmailClient";
import { Loader2 } from "lucide-react";

type Step = "checking" | "error";

// Supabase puts every email link at the same place on the Site URL:
//   /verify?token=...&type=signup|recovery|magiclink|invite|email_change&redirect_to=...
// This page is that place. It trades the one-time code for a confirmed account (or, for a reset
// link, for a short-lived session the reset page can use) and then moves the teacher on.
export default function ConfirmEmailPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("checking");
  const [message, setMessage] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const query = new URLSearchParams(window.location.search);
    const token = query.get("token") || query.get("token_hash") || "";
    const type = query.get("type") || "signup";
    // The one-time code should not stay in the address bar or the browser history.
    window.history.replaceState(null, "", window.location.pathname);

    if (!token) {
      setMessage("This link is missing its verification code. Ask for a new email and open the latest one.");
      setStep("error");
      return;
    }

    const client = createAuthEmailClient('st-pancratius-email-confirmation');
    client.auth
      .verifyOtp({ token_hash: token, type })
      .then(({ data, error }) => {
        if (error) {
          setMessage("This link has expired or was already used. Ask for a new email and open the latest one.");
          setStep("error");
          return;
        }

        // A password-reset link becomes a session the reset page can save a new password against.
        if (type === "recovery" || type === "magiclink") {
          const session = data.session;
          if (session?.access_token && session?.refresh_token) {
            const hash = new URLSearchParams({
              access_token: session.access_token,
              refresh_token: session.refresh_token,
              type: "recovery",
            }).toString();
            router.push(`/auth/teacher/reset-password#${hash}`);
            return;
          }
        }

        router.push("/auth/teacher/login?confirmed=1");
      })
      .catch(() => {
        setMessage("We could not confirm this link. Check your connection and try the email again.");
        setStep("error");
      });
  }, [router]);

  return (
    <AuthShell
      side="teacher"
      eyebrow="Teacher Portal"
      title="Checking your link."
      description="We are confirming your email address with Supabase."
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide uppercase text-emerald mb-1.5">Email confirmation</p>
        <h2 className="text-2xl font-semibold text-[#0A1628]">
          {step === "error" ? "This link no longer works" : "Confirming your email..."}
        </h2>
      </div>

      {step === "checking" && (
        <p role="status" className="flex items-center gap-2 text-sm text-[#5C6F85]">
          <Loader2 size={18} className="animate-spin" /> Checking your link...
        </p>
      )}

      {step === "error" && (
        <>
          <p className="text-sm text-[#5C6F85] leading-relaxed">{message}</p>
          <div className="mt-6 flex flex-col gap-3">
            <Link href="/auth/teacher/forgot-password" className="btn-primary w-full">
              Get a new link
            </Link>
            <Link href="/auth/teacher/login" className="btn-outline w-full">
              Sign in
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
}
