"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo, LogoMark } from "@/components/Logo";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { defaultSiteContent, mergeSiteContent, type SiteContent } from "@/lib/site-content";
import {
  ShieldCheck,
  MapPin,
  ScanFace,
  Clock,
  ArrowRight,
  UserCog,
  GraduationCap,
  Bell,
  BarChart3,
} from "lucide-react";

const ease = [0.16, 1, 0.3, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, delay: i * 0.1, ease },
  }),
};

// Headline slide timing, matching heroEdge/heroRise in globals.css. If JavaScript never runs,
// CSS plays the slide by itself at HEADLINE_START_MS.
const HEADLINE_START_MS = 4000;
const HEADLINE_END_MS = 5600;

/** Resolves once the page is drawing smoothly, or after 1.5s. */
function whenDrawingSmoothly(): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    let last = start;
    let smoothFrames = 0;
    const tick = (now: number) => {
      smoothFrames = now - last < 60 ? smoothFrames + 1 : 0;
      last = now;
      if (smoothFrames >= 4 || now - start > 1500) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export default function Home() {
  const [content, setContent] = useState<SiteContent>(defaultSiteContent);
  const headlineRef = useRef<HTMLHeadingElement>(null);

  // Slides the headline up on every load, and again when someone comes back to the page.
  useEffect(() => {
    const slide = (headlineRef.current?.getAnimations({ subtree: true }) ?? []).filter(
      (animation) => animation instanceof CSSAnimation && /^hero(Edge|Rise)$/.test(animation.animationName),
    );
    let cancelled = false;
    let frame = 0;

    // Setting the time straight after pause() makes the hold immediate; pause() alone waits for the next frame.
    const holdAt = (position: number) => slide.forEach((animation) => { animation.pause(); animation.currentTime = position; });

    // Moves forward only as frames are drawn, so a phone that freezes pauses the slide instead of skipping it.
    const playSlide = () => {
      cancelAnimationFrame(frame);
      let position = HEADLINE_START_MS;
      let last = performance.now();
      const step = (now: number) => {
        position += Math.min(Math.max(now - last, 0), 40);
        last = now;
        holdAt(position);
        if (position < HEADLINE_END_MS) frame = requestAnimationFrame(step);
      };
      holdAt(position);
      frame = requestAnimationFrame(step);
    };

    const alreadyPlaying = slide.some((animation) => Number(animation.currentTime) >= HEADLINE_START_MS);
    if (slide.length && !alreadyPlaying) {
      holdAt(0);
      const fontReady = Promise.race([
        document.fonts.load('700 40px "Playfair Display"').catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      void Promise.all([fontReady, whenDrawingSmoothly()]).then(() => { if (!cancelled) playSlide(); });
    }

    let wasHidden = false;
    const updateVisibility = () => {
      document.documentElement.classList.toggle("tab-hidden", document.hidden);
      if (wasHidden && !document.hidden) playSlide();
      wasHidden = document.hidden;
    };
    // Going "back" can restore this page from memory without a reload.
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) playSlide(); };
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("site_settings")
        .select("key,value")
        .in("key", ["site_content", "school_name_full", "primary_color", "theme", "wallpaper_id"]);
      const map: Record<string, unknown> = {};
      for (const row of (data as { key: string; value: unknown }[]) || []) {
        map[row.key] = row.value;
      }
      if (typeof map.primary_color === "string") document.documentElement.style.setProperty("--portal-primary", map.primary_color);
      if (typeof map.theme === "string") document.documentElement.dataset.portalTheme = map.theme;
      if (typeof map.wallpaper_id === "string") document.documentElement.dataset.portalWallpaper = map.wallpaper_id;
      let merged = defaultSiteContent;
      if (map.site_content && typeof map.site_content === "object") {
        merged = mergeSiteContent(map.site_content);
      }
      // fallback: use school_name_full setting if site_content not set
      if (typeof map.school_name_full === "string" && !((map.site_content as SiteContent | undefined)?.school_name_full)) {
        merged = { ...merged, school_name_full: map.school_name_full.replace(/^"|"$/g, "") };
      }
      setContent(merged);
    }
    load();
  }, []);

  const primary = content.primary_color || "#0F2340";
  const accent = content.accent_color || "#C9A227";
  const footer = content.footer_text.replace("{year}", String(new Date().getFullYear()));

  return (
    <main className="min-h-screen bg-[#0A1628] text-white overflow-x-hidden" style={{ ["--primary" as string]: primary, ["--accent" as string]: accent }}>
      {/* HERO */}
      <section className="relative min-h-screen flex flex-col hero-mesh noise">
        <div aria-hidden="true" className="home-particles pointer-events-none fixed inset-0 overflow-hidden"><i className="home-flare"/>{Array.from({length:16},(_,i)=><i key={i} className={`home-bubble home-bubble-${i+1}`}/>)}</div>
        {/* Decorative layers */}
        <div className="absolute inset-0 grid-pattern pointer-events-none" />
        {content.show_effects && (
          <>
            <div className="absolute top-[-10%] right-[-5%] w-[520px] h-[520px] rounded-full blur-[120px] pointer-events-none animate-pulse-soft" style={{ backgroundColor: `${primary}33` }} />
            <div className="absolute bottom-[10%] left-[-8%] w-[420px] h-[420px] rounded-full blur-[120px] pointer-events-none animate-pulse-soft" style={{ backgroundColor: `${accent}26`, animationDelay: "2s" }} />
            <div className="absolute top-[30%] left-[45%] w-[260px] h-[260px] rounded-full bg-[#4F8CFF]/10 blur-[100px] pointer-events-none" />
          </>
        )}

        {/* Top nav */}
        <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 py-4 sm:py-6 flex items-center justify-between gap-3">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
            <Logo light name={content.school_short_name} tagline={content.school_location_line} logoUrl={content.logo_url} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease }}
            className="hidden sm:flex items-center gap-2 text-sm text-white/60"
          >
            <span className="inline-block w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: primary }} />
            Secure attendance portal
          </motion.div>
        </header>

        {content.announcement && (
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8">
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80 backdrop-blur">
              {content.announcement}
            </div>
          </div>
        )}

        {/* Main content */}
        <div className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pb-10 sm:pb-16 pt-5 sm:pt-10 flex flex-col lg:flex-row items-center gap-8 sm:gap-14 lg:gap-10">
          {/* Left: headline */}
          <div className="flex-1 max-w-2xl">
            <motion.div
              custom={0}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[13px] text-white/75 backdrop-blur mb-8"
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
              {content.hero_badge}
            </motion.div>

            <h1 ref={headlineRef} className="hero-title font-serif font-bold text-[clamp(2.25rem,10vw,2.625rem)] sm:text-[56px] lg:text-[68px] leading-[1.05] tracking-[-0.02em] text-white max-w-full">
              <span className="hero-rise">
                {content.hero_title}
                <span className="hero-green block">{content.hero_title_highlight}</span>
              </span>
            </h1>

            <motion.p
              custom={2}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="mt-6 text-[17px] sm:text-[19px] leading-relaxed text-white/68 max-w-xl"
            >
              {content.hero_description}
            </motion.p>

            <motion.div
              custom={3}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="mt-10 flex flex-wrap gap-x-8 gap-y-4"
            >
              {[
                { icon: MapPin, label: "Location verified" },
                { icon: ScanFace, label: "Face recognition" },
                { icon: Clock, label: "Real-time sign-in" },
                { icon: ShieldCheck, label: "Secure & private" },
              ].map((f) => (
                <div key={f.label} className="flex items-center gap-2.5 text-sm text-white/70">
                  <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10" style={{ color: primary }}>
                    <f.icon size={16} />
                  </span>
                  <span>{f.label}</span>
                </div>
              ))}
            </motion.div>

            <motion.div
              custom={4}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="mt-12 flex items-center gap-4 text-sm text-white/45"
            >
              <div className="flex -space-x-2">
                {["#1E8F6A", "#D4A853", "#4F8CFF", "#8B7AE8"].map((c, i) => (
                  <div
                    key={i}
                    className="w-8 h-8 rounded-full border-2 border-[#0A1628] flex items-center justify-center text-[10px] font-semibold text-white"
                    style={{ backgroundColor: c }}
                  >
                    {["S", "P", "S", "E"][i]}
                  </div>
                ))}
              </div>
              <p>Built for the staff of {content.school_name_full}.</p>
            </motion.div>
          </div>

          {/* Right: role cards */}
          <div className="w-full lg:w-[480px] flex-shrink-0">
            <motion.div custom={2} variants={fadeUp} initial="hidden" animate="show" className="mb-4">
              <p className="text-sm font-medium text-white/50 tracking-wide uppercase">Choose your portal</p>
            </motion.div>

            <div className="space-y-4">
              {/* Teacher card */}
              <div style={{ animationDelay: ".3s" }} className="rise-solid group relative rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-xl p-5 sm:p-7 hover:bg-white/[0.09] transition-all duration-300">
                <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" style={{ background: `linear-gradient(to bottom right, ${primary}1a, transparent)` }} />
                <div className="relative flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${primary}26`, borderColor: `${primary}33`, color: primary }}>
                    <GraduationCap size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-semibold text-white">Teacher</h2>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border" style={{ backgroundColor: `${primary}26`, color: '#A7F0D8', borderColor: `${primary}33` }}>
                        Staff
                      </span>
                    </div>
                    <p className="mt-1.5 text-[14px] text-white/60 leading-relaxed">
                      {content.teacher_card_text}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Link href="/auth/teacher/login" className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5" style={{ backgroundColor: primary }}>
                        Sign in
                        <ArrowRight size={16} />
                      </Link>
                      <Link href="/auth/teacher/register" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-all">
                        Create account
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Admin card */}
              <div style={{ animationDelay: ".4s" }} className="rise-solid group relative rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-xl p-5 sm:p-7 hover:bg-white/[0.09] transition-all duration-300">
                <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" style={{ background: `linear-gradient(to bottom right, ${accent}1a, transparent)` }} />
                <div className="relative flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${accent}26`, borderColor: `${accent}33`, color: accent }}>
                    <UserCog size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-semibold text-white">Admin</h2>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border" style={{ backgroundColor: `${accent}26`, color: '#F5DEB3', borderColor: `${accent}33` }}>
                        Management
                      </span>
                    </div>
                    <p className="mt-1.5 text-[14px] text-white/60 leading-relaxed">
                      {content.admin_card_text}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Link href="/auth/admin/login" className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-[#1A2433] transition-all hover:-translate-y-0.5" style={{ backgroundColor: accent }}>
                        Sign in
                        <ArrowRight size={16} />
                      </Link>
                      <Link href="/auth/admin/register" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-all">
                        Admin access
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <motion.p custom={5} variants={fadeUp} initial="hidden" animate="show" className="mt-5 text-[12px] text-white/40 leading-relaxed px-1">
              Admin access is restricted. Only the school&apos;s authorised administrator can sign in or grant admin access.
            </motion.p>
          </div>
        </div>

        {/* Bottom feature strip */}
        <div className="relative z-10 border-t border-white/10 bg-black/10 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-6 sm:px-8 py-5 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: MapPin, text: "On-campus geofence check" },
              { icon: ScanFace, text: "Face verification on sign-in" },
              { icon: Bell, text: "Instant attendance notifications" },
              { icon: BarChart3, text: "Live admin oversight" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-[13px] text-white/60">
                <item.icon size={16} className="flex-shrink-0" style={{ color: accent }} />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 bg-[#070F1E] border-t border-white/5 py-8">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-white/40">
          <div className="flex items-center gap-3">
            <LogoMark light className="w-8 h-8" />
            <span>{footer}</span>
          </div>
          <span className="text-white/30">{content.portal_tagline}</span>
        </div>
      </footer>
    </main>
  );
}
