"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ArrowLeft } from "lucide-react";
import { AmbientFX } from "@/components/AmbientFX";
import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";

export function AuthShell({
  children,
  eyebrow,
  title,
  description,
  side,
}: {
  children: React.ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  side: "teacher" | "admin";
}) {
  const [burst, setBurst] = useState<{ x: number; y: number; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname && !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      card.current?.animate([
        { transform: "perspective(1200px) rotateY(0deg)" },
        { transform: "perspective(1200px) rotateY(6deg)" },
        { transform: "perspective(1200px) rotateY(0deg)" },
      ], { duration: 500, easing: "ease-in-out" });
    }
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function decorateTransition(event: React.MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const link = (event.target as Element).closest("a");
    if (!link || !/^\/auth\/(teacher|admin)\/(login|register)$/.test(link.pathname)) return;
    const box = event.currentTarget.getBoundingClientRect();
    setBurst({ x: event.clientX - box.left, y: event.clientY - box.top, id: Date.now() });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setBurst(null), 700);
  }

  return (
    <div className="auth-page-root min-h-screen bg-[#0A1628] hero-mesh noise relative flex flex-col">
      <AmbientFX />
      <div className="absolute inset-0 grid-pattern pointer-events-none" />
      <div className="absolute top-[-10%] right-[10%] w-[420px] h-[420px] rounded-full bg-emerald/15 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[0%] left-[5%] w-[360px] h-[360px] rounded-full bg-gold/10 blur-[120px] pointer-events-none" />

      <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 py-4 sm:py-6 flex items-center justify-between gap-3">
        <Logo light />
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-white/65 hover:text-white transition-colors"
        >
          <ArrowLeft size={16} />
          Back to home
        </Link>
      </header>

      <div className="auth-center-wrap relative z-10 flex-1 flex items-start sm:items-center justify-center px-4 sm:px-8 py-6 sm:py-10">
        <div className="w-full max-w-5xl mx-auto grid xl:grid-cols-2 gap-6 sm:gap-10 xl:gap-16 items-center justify-items-center xl:justify-items-stretch">
          <div className="auth-intro hidden xl:block">
            <p className="inline-flex items-center gap-2 text-sm font-medium tracking-wide uppercase text-white/50 mb-5">
              <span className={`w-8 h-px ${side === "teacher" ? "bg-emerald-light" : "bg-gold"}`} />
              {eyebrow}
            </p>
            <h1 className="font-serif text-5xl leading-[1.1] text-white tracking-[-0.02em]">
              {title}
            </h1>
            <p className="mt-5 text-lg text-white/65 leading-relaxed max-w-md">
              {description}
            </p>
            <div className="mt-10 space-y-4">
              {side === "teacher" ? (
                <>
                  <FeatureLine text="Sign in and out from your dashboard" />
                  <FeatureLine text="Location and face verification for every attendance" />
                  <FeatureLine text="Your records and notifications in one place" />
                </>
              ) : (
                <>
                  <FeatureLine text="See every teacher's attendance in real time" />
                  <FeatureLine text="Review teacher profiles and school settings" />
                  <FeatureLine text="Controlled admin access for school security" />
                </>
              )}
            </div>
            <div className="mt-12 pt-8 border-t border-white/10 text-sm text-white/40">
              St Pancratius Secondary School, Ebe
            </div>
          </div>

          <div className="w-full auth-shell-motion">
            <div ref={card} onClickCapture={decorateTransition} className="auth-glass-card bg-white rounded-3xl shadow-[0_20px_80px_rgba(0,0,0,0.25)] p-5 sm:p-9 border border-white/20 min-w-0">
              <div className="xl:hidden mb-6">
                <p className={`inline-flex items-center gap-2 text-xs font-semibold tracking-wide uppercase ${side === "teacher" ? "text-emerald" : "text-[#B8892E]"} mb-2`}>
                  {eyebrow}
                </p>
                <h1 className="font-serif text-3xl text-[#0A1628] leading-tight">{title}</h1>
                <p className="mt-2 text-sm text-[#5C6F85]">{description}</p>
              </div>
              {children}
              {burst && <span className="auth-particles" aria-hidden="true" key={burst.id} style={{ left: burst.x, top: burst.y }}>{Array.from({ length: 20 }, (_, i) => <i key={i} style={{ "--angle": `${i * 18}deg`, "--distance": `${20 + (i % 5) * 8}px` } as React.CSSProperties} />)}</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureLine({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-3 text-[15px] text-white/75">
      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gold flex-shrink-0" />
      <span>{text}</span>
    </div>
  );
}
