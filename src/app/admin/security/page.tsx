"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/lib/auth-context";
import { ShieldAlert, ShieldCheck, RefreshCw } from "lucide-react";

type Row = { id: number; created_at: string; event: string; severity: "info" | "warn" | "alert"; actor_email: string | null; target: string | null; ip: string | null; user_agent: string | null; details: Record<string, unknown> | null };
type Filter = "all" | "failed" | "alerts";

const LABEL: Record<string, string> = {
  login_success: "Sign-in", login_failed: "Failed sign-in", suspicious_login_attempts: "Suspicious sign-in attempts",
  new_device_or_location_login: "Sign-in from a new location", ip_auto_blocked: "IP address blocked",
  teacher_removed: "Teacher removed", teacher_remove_failed: "Teacher removal failed", teacher_remove_bad_password: "Wrong admin password (removal)",
};

export default function SecurityLogsPage() {
  const { profile } = useAuthContext();
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const allowed = profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    let q = supabase.from("security_logs").select("id,created_at,event,severity,actor_email,target,ip,user_agent,details").order("created_at", { ascending: false }).limit(50);
    if (filter === "failed") q = q.in("event", ["login_failed", "suspicious_login_attempts", "ip_auto_blocked"]);
    if (filter === "alerts") q = q.eq("severity", "alert");
    const { data, error } = await q;
    if (error) setErr("Security logs are not available yet. Run the latest Supabase migration."); else setRows((data || []) as Row[]);
    setLoading(false);
  }, [filter]);
  useEffect(() => { if (allowed) void load(); else setLoading(false); }, [allowed, load]);

  if (!allowed) return <section className="p-5 sm:p-8 max-w-5xl mx-auto"><div className="glass p-8 text-white/75">Only the primary administrator can view security logs.</div></section>;
  const alerts = rows.filter((r) => r.severity === "alert" && Date.now() - new Date(r.created_at).getTime() < 864e5).length;

  return (
    <section className="p-5 sm:p-8 max-w-6xl mx-auto page-enter">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-medium text-[#e8c86f] mb-1">Last 50 events</p><h1 className="font-serif text-3xl sm:text-4xl text-white">Security Logs</h1></div>
        <button type="button" className="icon-button" onClick={() => void load()} aria-label="Refresh"><RefreshCw size={18} className={loading ? "animate-spin" : ""} /></button>
      </header>
      {alerts > 0 && <div role="alert" className="mb-5 flex items-center gap-3 rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-red-200"><ShieldAlert size={20} />{alerts} security alert{alerts === 1 ? "" : "s"} in the last 24 hours.</div>}
      <div className="mb-5 flex flex-wrap gap-2">
        {([["all", "All"], ["failed", "Failed logins"], ["alerts", "Alerts"]] as [Filter, string][]).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`sec-chip ${filter === k ? "on" : ""}`}>{l}</button>
        ))}
      </div>
      {err && <p className="text-red-300 mb-4">{err}</p>}
      {loading ? <div className="skeleton h-48" /> : rows.length === 0 ? <div className="glass p-8 text-center text-white/60"><ShieldCheck className="mx-auto mb-2 text-[#e8c86f]" />No events to show.</div> : (
        <div className="space-y-3">
          {rows.map((r) => (
            <article key={r.id} className={`glass rounded-2xl p-4 sec-row sev-${r.severity}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-white font-semibold">{LABEL[r.event] || r.event}</h2>
                <time className="text-xs text-white/50">{new Date(r.created_at).toLocaleString()}</time>
              </div>
              <p className="mt-1 text-sm text-white/70 break-words">
                {[r.actor_email, r.target && `→ ${r.target}`, r.ip && `IP ${r.ip}`].filter(Boolean).join(" · ") || "—"}
              </p>
              {typeof r.details?.message === "string" && <p className="mt-1 text-xs text-white/50 break-words">{r.details.message}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
