"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { CalendarDays } from "lucide-react";

export function DashboardBanner({ firstName, audience, date, avatarUrl }: { firstName: string; audience: "Teacher" | "Admin"; date: string; avatarUrl?: string | null }) {
  const [image, setImage] = useState("");
  useEffect(() => {
    let alive = true;
    try { const cached = localStorage.getItem("stp:dashboard-banner"); if (cached) setImage(cached); } catch {}
    void supabase.from("site_settings").select("value").eq("key", "banner_image_url").maybeSingle().then(({ data }) => {
      if (!alive) return;
      const value = typeof data?.value === "string" ? data.value.replace(/^\"|\"$/g, "") : "";
      setImage(value);
      try { if (value) localStorage.setItem("stp:dashboard-banner", value); else localStorage.removeItem("stp:dashboard-banner"); } catch {}
    });
    return () => { alive = false; };
  }, []);
  return <section className="dashboard-banner mb-6" style={image ? { backgroundImage: `linear-gradient(90deg,rgba(5,8,23,.94),rgba(5,8,23,.6) 58%,rgba(5,8,23,.38)),url("${image}")` } : undefined}>
    <div className="flex items-center gap-4 min-w-0">
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden avatar-ring bg-white/10 text-[#f2d788] grid place-items-center text-xl font-semibold flex-shrink-0">
        {avatarUrl ? <img src={avatarUrl} alt={`${firstName} profile`} className="w-full h-full object-cover"/> : firstName.slice(0,1).toUpperCase()}
      </div>
      <div className="min-w-0"><p className="text-xs uppercase tracking-[.2em] text-[#edcf7d]">{audience} dashboard</p><h1 className="font-serif text-3xl sm:text-4xl text-white mt-2 break-words">Welcome back, <span className="text-[#edcf7d]">{firstName}</span></h1></div>
    </div>
    <div className="banner-date"><CalendarDays size={16} className="text-[#edcf7d]"/>{date}</div>
  </section>;
}
