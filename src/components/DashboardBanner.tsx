"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { CalendarDays } from "lucide-react";

export function DashboardBanner({ firstName, audience, date }: { firstName: string; audience: "Teacher" | "Admin"; date: string }) {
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
    <div><p className="text-xs uppercase tracking-[.2em] text-[#edcf7d]">{audience} dashboard</p><h1 className="font-serif text-3xl sm:text-4xl text-white mt-2">Welcome back, <span className="text-[#edcf7d]">{firstName}</span></h1></div>
    <div className="banner-date"><CalendarDays size={16} className="text-[#edcf7d]"/>{date}</div>
  </section>;
}
