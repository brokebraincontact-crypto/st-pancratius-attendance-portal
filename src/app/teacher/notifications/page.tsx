"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import type { Notification } from "@/lib/types";
import { Bell, CheckCheck, Loader2, CheckCircle2, AlertTriangle, Info, Clock } from "lucide-react";
import { toast } from "sonner";

export default function TeacherNotificationsPage() {
  const { userId } = useAuthContext();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setItems((data as Notification[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  async function markAllRead() {
    if (!userId) return;
    setMarking(true);
    try {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);
      if (error) throw error;
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("All notifications marked as read");
    } catch {
      toast.error("Could not mark notifications as read.");
    } finally {
      setMarking(false);
    }
  }

  async function markOneRead(id: string) {
    try {
      await supabase.from("notifications").update({ is_read: true }).eq("id", id).eq("user_id", userId);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {}
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  function iconFor(type: string) {
    switch (type) {
      case "success": return <CheckCircle2 size={18} className="text-emerald" />;
      case "warning":
      case "late": return <AlertTriangle size={18} className="text-orange-500" />;
      case "error": return <AlertTriangle size={18} className="text-red-500" />;
      default: return <Info size={18} className="text-[#4F8CFF]" />;
    }
  }

  function bgFor(type: string) {
    switch (type) {
      case "success": return "bg-emerald-pale";
      case "warning":
      case "late": return "bg-orange-50";
      case "error": return "bg-red-50";
      default: return "bg-[#F0F6FF]";
    }
  }

  return (
    <div className="p-5 sm:p-8 max-w-4xl mx-auto page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-medium text-emerald mb-1">Teacher dashboard</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">Notifications</h1>
          <p className="mt-2 text-[#5C6F85]">
            Sign-in confirmations and important updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} disabled={marking} className="btn-outline !py-2.5 !px-4 text-sm self-start">
            {marking ? <Loader2 size={16} className="animate-spin" /> : <CheckCheck size={16} />}
            Mark all as read
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF1F5] flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[#5C6F85]">
            <Bell size={16} />
            <span>{items.length} notification{items.length === 1 ? "" : "s"}</span>
          </div>
          {unreadCount > 0 && (
            <span className="text-xs font-medium text-emerald bg-emerald-pale px-2.5 py-1 rounded-full">
              {unreadCount} unread
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center text-[#7B8CA3] gap-2">
            <Loader2 size={18} className="animate-spin" /> Loading...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F3F6F9] flex items-center justify-center text-[#9AA9BA] mx-auto mb-4">
              <Bell size={24} />
            </div>
            <p className="font-medium text-[#1A2433]">No notifications yet</p>
            <p className="text-sm text-[#7B8CA3] mt-1">When you sign in or sign out, you&apos;ll see a confirmation here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EDF1F5]">
            {items.map((n) => (
              <li
                key={n.id}
                className={`px-6 py-5 flex gap-4 ${n.is_read ? "bg-white" : "bg-[#FAFCFF]"}`}
                onClick={() => { if (!n.is_read) markOneRead(n.id); }}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${bgFor(n.type)}`}>
                  {iconFor(n.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className={`text-sm ${n.is_read ? "text-[#3E4F63]" : "text-[#0A1628] font-semibold"}`}>
                      {n.title}
                    </p>
                    {!n.is_read && <span className="w-2 h-2 rounded-full bg-emerald mt-1.5 flex-shrink-0" />}
                  </div>
                  <p className="text-sm text-[#5C6F85] mt-1 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] text-[#9AA9BA] mt-2 flex items-center gap-1.5">
                    <Clock size={12} />
                    {new Date(n.created_at).toLocaleString("en-NG", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
