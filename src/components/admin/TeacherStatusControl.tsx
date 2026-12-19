"use client";

import { useState } from "react";
import { LockKeyhole, ShieldCheck, UserRoundX, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { Teacher } from "@/lib/types";

export function TeacherStatusControl({ teacher, canManage, onComplete }: { teacher: Teacher; canManage: boolean; onComplete: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!canManage) return null;
  const disabled = teacher.is_disabled === true;
  const action = disabled ? "reactivate" : "disable";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Your admin session expired. Sign in again.");
      const response = await fetch("/api/admin/teachers/status", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ teacherId: teacher.id, action, password, reason }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Teacher status could not be changed.");
      toast.success(action === "disable" ? "Teacher disabled. Records and photos were retained." : "Teacher reactivated.");
      setOpen(false); setPassword(""); setReason(""); onComplete();
      if (result.warning) toast.warning(result.warning);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Teacher status could not be changed.");
    } finally { setBusy(false); }
  }

  return <div className="glass rounded-2xl p-4 mb-6 border border-amber-200/20">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-semibold text-white">Account status</p><p className="text-xs text-white/55 mt-1">{disabled ? "Disabled · history, profile and photos are retained." : "Active"}</p></div>
      <button type="button" className={disabled ? "btn-outline !px-4 !py-2.5 text-xs" : "btn-outline !px-4 !py-2.5 text-xs text-rose-100"} onClick={() => setOpen((value) => !value)}>
        {disabled ? <UserRoundCheck size={15} /> : <UserRoundX size={15} />}{disabled ? "Reactivate" : "Disable teacher"}
      </button>
    </div>
    {open && <form onSubmit={submit} className="mt-4 grid gap-3 border-t border-white/10 pt-4">
      <div className="flex gap-2 text-xs text-white/60"><ShieldCheck size={15} className="text-[#e8c86f]"/>Primary admin only · password re-check required · no deletion</div>
      <label className="text-xs text-white/70">Reason (required)<textarea className="input mt-1" required minLength={5} maxLength={500} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Enter a brief reason for the audit record" /></label>
      <label className="text-xs text-white/70">Confirm primary admin password<div className="relative mt-1"><input className="input pr-10" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /><LockKeyhole size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40"/></div></label>
      <div className="flex flex-wrap gap-2 justify-end"><button type="button" className="btn-outline !px-4 !py-2.5 text-xs" onClick={() => setOpen(false)} disabled={busy}>Cancel</button><button type="submit" className={disabled ? "btn-primary !px-4 !py-2.5 text-xs" : "btn-primary !px-4 !py-2.5 text-xs !bg-rose-600 !text-white"} disabled={busy}>{busy ? "Verifying…" : disabled ? "Verify and reactivate" : "Verify and disable"}</button></div>
    </form>}
  </div>;
}
