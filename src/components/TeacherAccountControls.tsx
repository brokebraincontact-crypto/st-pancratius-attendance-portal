"use client";

import { useEffect, useState } from "react";
import { History, Loader2, Trash2, UserCheck, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { Teacher } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

const NOT_SET_UP = "PGRST202"; // the function is not in the database yet

type CardProps = { teacher: Teacher; name: string; onChanged: () => void; onRemove: () => void };

/** The Disable / Re-enable and Remove buttons at the bottom of a teacher card. */
export function TeacherAccountButtons({ teacher, name, onChanged, onRemove }: CardProps) {
  const [busy, setBusy] = useState(false);
  const disabled = Boolean(teacher.is_disabled);

  async function toggle() {
    setBusy(true);
    const { error } = await supabase.rpc("set_teacher_disabled", { p_teacher_id: teacher.id, p_disabled: !disabled });
    setBusy(false);
    if (error) {
      toast.error(error.code === NOT_SET_UP ? "The database update for Disable has not been run yet. Nothing was changed." : friendlyError(error));
      return;
    }
    toast.success(disabled ? `${name} can sign in again.` : `${name} is disabled and can no longer sign in.`);
    onChanged();
  }

  const Icon = busy ? Loader2 : disabled ? UserCheck : UserX;
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[.09] pt-4">
      <button type="button" className="btn-outline teacher-action" onClick={() => void toggle()} disabled={busy} aria-label={`${disabled ? "Re-enable" : "Disable"} ${name}`}>
        <Icon size={16} className={busy ? "animate-spin" : ""} />
        {disabled ? "Re-enable" : "Disable"}
      </button>
      <button type="button" className="btn-outline teacher-action teacher-action-danger" onClick={onRemove} disabled={busy} aria-label={`Remove ${name}`}>
        <Trash2 size={16} />
        Remove
      </button>
    </div>
  );
}

function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <button type="button" className="absolute inset-0 bg-black/70 backdrop-blur-md" aria-label="Close" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={title} className="relative w-full max-w-md max-h-[90vh] overflow-y-auto glass-dark rounded-[28px] p-5 sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-2xl text-white">{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

type RemoveProps = { teacher: Teacher; name: string; onClose: () => void; onRemoved: () => void };

export function RemoveTeacherPopup({ teacher, name, onClose, onRemoved }: RemoveProps) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) onClose(); };

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/admin/remove-teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ teacherId: teacher.id, password }),
      });
      const result = (await res.json()) as { error?: string; photosDeleted?: boolean };
      if (!res.ok) { setError(result.error ?? "Could not remove this teacher."); return; }
      toast.success(`${name} has been removed. Attendance history was kept.`);
      if (!result.photosDeleted) toast.warning("Some of their stored pictures could not be deleted. Delete them in Supabase Storage.");
      onRemoved();
    } catch {
      // The request may have reached the server, so do not claim that nothing happened.
      setError("The connection was lost. Refresh this page to check whether the teacher was removed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popup title="Remove teacher?" onClose={close}>
      <form onSubmit={(e) => void remove(e)}>
        <p className="text-sm leading-relaxed text-white/75">
          This permanently deletes the login, profile and face template of <strong className="text-white">{name}</strong> ({teacher.email}). It cannot be undone. Past attendance stays in your reports.
        </p>
        <label className="label mt-5 block" htmlFor="admin-password">Your admin password</label>
        <input id="admin-password" type="password" className="input" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn-outline teacher-action" onClick={close} disabled={busy}>Cancel</button>
          <button type="submit" className="btn-outline teacher-action teacher-action-remove" disabled={busy || !password}>
            {busy && <Loader2 size={16} className="animate-spin" />}
            {busy ? "Removing..." : "Remove teacher"}
          </button>
        </div>
      </form>
    </Popup>
  );
}

type LogRow = { id: number; created_at: string; action: string; teacher_name: string | null; teacher_email: string | null; admin_name: string | null; admin_email: string | null };

/** Who disabled, re-enabled or removed whom, and when. */
export function TeacherAccountLog() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [error, setError] = useState(false);

  async function show() {
    setOpen(true);
    setRows(null);
    setError(false);
    const { data, error: loadError } = await supabase.from("teacher_account_log")
      .select("id,created_at,action,teacher_name,teacher_email,admin_name,admin_email")
      .order("created_at", { ascending: false }).limit(100);
    if (loadError) setError(true);
    else setRows(data as LogRow[]);
  }

  return (
    <>
      <button type="button" onClick={() => void show()} className="glass-dark inline-flex min-h-[44px] items-center gap-2 self-start rounded-full px-4 py-2 text-sm text-white/65"><History size={16} />Account log</button>
      {open && (
        <Popup title="Account log" onClose={() => setOpen(false)}>
          {error ? <p className="text-sm text-white/65">The account log could not be loaded.</p>
            : !rows ? <div className="skeleton h-24" />
            : rows.length === 0 ? <p className="text-sm text-white/65">No teacher has been disabled or removed yet.</p>
            : <ul className="space-y-3">{rows.map((r) => (
                <li key={r.id} className="glass break-words p-4 text-sm text-white/75">
                  <p><strong className="text-white">{r.admin_name || r.admin_email}</strong> {r.action} <strong className="text-white">{r.teacher_name || r.teacher_email}</strong></p>
                  <p className="mt-1 text-xs text-white/45">{r.teacher_email} · {new Date(r.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</p>
                </li>
              ))}</ul>}
        </Popup>
      )}
    </>
  );
}
