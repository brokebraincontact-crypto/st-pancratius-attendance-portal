"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

const IDLE_MS = 2 * 60 * 60 * 1000; // 2 hours
const KEY = "portal:last-active";

// 1) Pauses all ambient animation while the tab is hidden (battery).
// 2) Signs the user out after 2 hours without activity. Activity is shared through
//    localStorage so every open tab agrees, and Supabase's SIGNED_OUT event closes the others.
export function RuntimeGuards() {
  useEffect(() => {
    const vis = () => document.documentElement.classList.toggle("tab-hidden", document.hidden);
    vis();
    document.addEventListener("visibilitychange", vis);

    let last = 0;
    const touch = () => {
      const now = Date.now();
      if (now - last < 15000) return;
      last = now;
      try { localStorage.setItem(KEY, String(now)); } catch {}
    };
    touch();
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const timer = window.setInterval(async () => {
      let stamp = Date.now();
      try { stamp = Number(localStorage.getItem(KEY) || Date.now()); } catch {}
      if (Date.now() - stamp < IDLE_MS) return;
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        await supabase.auth.signOut();
        window.location.href = "/";
      }
    }, 60000);

    return () => {
      document.removeEventListener("visibilitychange", vis);
      events.forEach((e) => window.removeEventListener(e, touch));
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
