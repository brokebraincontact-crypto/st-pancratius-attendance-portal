"use client";

import { useCallback, useEffect, useRef } from "react";

type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  execute: (id: string) => void;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Widget } }
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
let scriptPromise: Promise<Widget> | null = null;
function loadTurnstile(): Promise<Widget> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<Widget>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error("Security check could not load. Please try again."));
    script.onerror = () => { script.remove(); reject(new Error("Security check could not load. Please try again.")); };
    document.head.appendChild(script);
  }).catch((error) => { scriptPromise = null; throw error; });
  return scriptPromise!;
}

export function useTurnstile() {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const ready = useRef<Promise<Widget> | null>(null);
  const pending = useRef<{ resolve: (token: string) => void; reject: (error: Error) => void } | null>(null);
  useEffect(() => {
    if (!siteKey) return;
    let disposed = false;
    ready.current = loadTurnstile().then((api) => {
      if (disposed || !container.current) throw new Error("Security check is unavailable. Please try again.");
      widget.current = api.render(container.current, {
        sitekey: siteKey,
        execution: "execute",
        appearance: "interaction-only",
        callback: (token: string) => { pending.current?.resolve(token); pending.current = null; },
        "error-callback": () => { pending.current?.reject(new Error("Security check failed. Please try again.")); pending.current = null; },
        "expired-callback": () => { pending.current?.reject(new Error("Security check expired. Please try again.")); pending.current = null; },
      });
      return api;
    });
    // Keep a failed load observable for submissions without an unhandled rejection.
    void ready.current.catch(() => {});
    return () => {
      disposed = true;
      pending.current?.reject(new Error("Security check was interrupted. Please try again."));
      pending.current = null;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
      ready.current = null;
    };
  }, []);

  const getToken = useCallback(async (): Promise<string | undefined> => {
    if (!siteKey) return undefined;
    if (!ready.current) throw new Error("Security check is not ready. Please try again.");
    const api = await ready.current;
    const id = widget.current;
    if (!id || pending.current) throw new Error("Security check is not ready. Please try again.");
    api.reset(id);
    return new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => { pending.current = null; reject(new Error("Security check timed out. Please try again.")); }, 90000);
      pending.current = { resolve: (token) => { clearTimeout(timer); resolve(token); }, reject: (error) => { clearTimeout(timer); reject(error); } };
      try { api.execute(id); } catch (error) { pending.current = null; clearTimeout(timer); reject(error); }
    });
  }, []);
  return { getToken, challenge: <div ref={container} className="turnstile-container" /> };
}
