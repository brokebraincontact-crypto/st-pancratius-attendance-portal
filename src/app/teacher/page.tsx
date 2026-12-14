"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { formatTime, formatDateLong, todayISODateLagos } from "@/lib/utils";
import type { TeacherAttendance, Notification } from "@/lib/types";
import {
  Clock,
  MapPin,
  ScanFace,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  LogIn,
  LogOut,
  CalendarDays,
  Bell,
  TrendingUp,
} from "lucide-react";

export default function TeacherOverviewPage() {
  const { teacher, userId, email, profile } = useAuthContext();
  const [today, setToday] = useState<TeacherAttendance | null>(null);
  const [recentNotifs, setRecentNotifs] = useState<Notification[]>([]);
  const [monthStats, setMonthStats] = useState({ total: 0, onTime: 0, late: 0 });
  const [loading, setLoading] = useState(true);

  const name = teacher?.full_name || profile?.full_name || "Teacher";
  const firstName = name.split(" ")[0];
  const todayDate = todayISODateLagos();

  useEffect(() => {
    async function load() {
      if (!userId) return;
      setLoading(true);
      try {
        const [attRes, notifRes, monthRes] = await Promise.all([
          supabase
            .from("teacher_attendance")
            .select("*")
            .eq("user_id", userId)
            .eq("date", todayDate)
            .maybeSingle(),
          supabase
            .from("notifications")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(4),
          supabase
            .from("teacher_attendance")
            .select("id,is_late,status")
            .eq("user_id", userId)
            .gte("date", todayDate.slice(0, 7) + "-01"),
        ]);

        setToday((attRes.data as TeacherAttendance) ?? null);
        setRecentNotifs((notifRes.data as Notification[]) ?? []);

        const rows = (monthRes.data as { is_late: boolean }[]) || [];
        setMonthStats({
          total: rows.length,
          late: rows.filter((r) => r.is_late).length,
          onTime: rows.filter((r) => !r.is_late).length,
        });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [userId, todayDate]);

  const signedIn = !!today?.sign_in_time;
  const signedOut = !!today?.sign_out_time;

  const statusLabel = !signedIn
    ? "Not signed in"
    : signedOut
    ? "Signed out"
    : today?.is_late
    ? "Signed in (Late)"
    : "Signed in (On time)";

  const statusColor = !signedIn
    ? "text-amber-700 bg-amber-50 border-amber-200"
    : signedOut
    ? "text-slate-700 bg-slate-100 border-slate-200"
    : today?.is_late
    ? "text-orange-700 bg-orange-50 border-orange-200"
    : "text-emerald-700 bg-emerald-50 border-emerald-200";

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-medium text-emerald mb-1">Teacher dashboard</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">
            Good day, {firstName}.
          </h1>
          <p className="mt-2 text-[#5C6F85]">{formatDateLong(new Date().toISOString())}</p>
        </div>
        <div className={`inline-flex items-center gap-2 self-start px-4 py-2 rounded-full border text-sm font-medium ${statusColor}`}>
          <span className={`w-2 h-2 rounded-full ${!signedIn ? "bg-amber-500" : signedOut ? "bg-slate-400" : today?.is_late ? "bg-orange-500" : "bg-emerald-500"}`} />
          {statusLabel}
        </div>
      </div>

      {/* Face photo warning */}
      {!loading && teacher && !teacher.face_photo_url && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 flex-shrink-0">
            <ScanFace size={22} />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-amber-900">Face photo required for attendance</p>
            <p className="text-sm text-amber-800 mt-0.5">
              Upload your attendance face photo in your profile so your identity can be verified when you sign in.
            </p>
          </div>
          <Link href="/teacher/profile" className="btn-outline !py-2.5 !px-4 text-sm border-amber-300 bg-white text-amber-900 hover:bg-amber-100 whitespace-nowrap">
            Go to profile
          </Link>
        </div>
      )}

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        {/* Today's attendance card */}
        <div className="lg:col-span-2 rounded-2xl bg-[#0A1628] text-white p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald/20 blur-[80px] pointer-events-none" />
          <div className="absolute bottom-0 left-10 w-40 h-40 bg-gold/10 blur-[60px] pointer-events-none" />
          <div className="relative">
            <p className="text-sm text-white/55 font-medium tracking-wide uppercase">Today&apos;s attendance</p>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl text-white">
              {!signedIn
                ? "You haven't signed in yet"
                : signedOut
                ? "You're signed out for today"
                : "You're signed in"}
            </h2>
            <p className="mt-2 text-white/65 max-w-lg">
              {!signedIn
                ? "When you're at school, mark your attendance. You'll need your location on and a quick face verification."
                : signedOut
                ? `Signed in at ${formatTime(today?.sign_in_time)} and signed out at ${formatTime(today?.sign_out_time)}.`
                : `Signed in at ${formatTime(today?.sign_in_time)}${today?.is_late ? ` (${today.late_minutes} min late)` : " (on time)"}. Don't forget to sign out when you leave.`}
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-3">
                <LogIn size={18} className="text-[#3DD6A3]" />
                <div>
                  <p className="text-[11px] text-white/50 uppercase tracking-wide">Sign in</p>
                  <p className="text-sm font-medium text-white">{formatTime(today?.sign_in_time)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-3">
                <LogOut size={18} className="text-gold-light" />
                <div>
                  <p className="text-[11px] text-white/50 uppercase tracking-wide">Sign out</p>
                  <p className="text-sm font-medium text-white">{formatTime(today?.sign_out_time)}</p>
                </div>
              </div>
              {today?.is_late && (
                <div className="flex items-center gap-3 bg-orange-500/10 border border-orange-400/20 rounded-xl px-4 py-3">
                  <AlertCircle size={18} className="text-orange-300" />
                  <div>
                    <p className="text-[11px] text-orange-200/70 uppercase tracking-wide">Late by</p>
                    <p className="text-sm font-medium text-orange-100">{today.late_minutes} minutes</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8">
              <Link
                href="/teacher/attendance"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-emerald-dark transition-all hover:-translate-y-0.5 shadow-emerald"
              >
                {!signedIn ? "Sign in now" : !signedOut ? "Sign out now" : "View attendance"}
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>

        {/* Quick info */}
        <div className="rounded-2xl bg-white border border-[#E8EDF3] p-6 shadow-soft">
          <p className="text-sm font-semibold text-[#0A1628] mb-5">Before you mark attendance</p>
          <div className="space-y-4">
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-pale flex items-center justify-center text-emerald flex-shrink-0">
                <MapPin size={18} />
              </div>
              <div>
                <p className="text-sm font-medium text-[#1A2433]">Be at school</p>
                <p className="text-xs text-[#5C6F85] mt-0.5">Your device location must be on and inside the school premises.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-pale flex items-center justify-center text-emerald flex-shrink-0">
                <ScanFace size={18} />
              </div>
              <div>
                <p className="text-sm font-medium text-[#1A2433]">Face verification</p>
                <p className="text-xs text-[#5C6F85] mt-0.5">We&apos;ll confirm your face matches the photo in your profile.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-pale flex items-center justify-center text-emerald flex-shrink-0">
                <Clock size={18} />
              </div>
              <div>
                <p className="text-sm font-medium text-[#1A2433]">Sign in &amp; sign out</p>
                <p className="text-xs text-[#5C6F85] mt-0.5">Sign in when you arrive and sign out when you close for the day.</p>
              </div>
            </div>
          </div>
          <div className="mt-6 pt-5 border-t border-[#EDF1F5]">
            <p className="text-xs text-[#7B8CA3]">
              Signed in as <span className="text-[#1A2433] font-medium">{email}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-[#5C6F85]">This month</span>
            <span className="w-9 h-9 rounded-lg bg-[#F0F6FF] text-[#3B7DDD] flex items-center justify-center"><CalendarDays size={18} /></span>
          </div>
          <p className="text-3xl font-semibold text-[#0A1628]">{monthStats.total}</p>
          <p className="text-xs text-[#7B8CA3] mt-1">Days attended</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-[#5C6F85]">On time</span>
            <span className="w-9 h-9 rounded-lg bg-emerald-pale text-emerald flex items-center justify-center"><CheckCircle2 size={18} /></span>
          </div>
          <p className="text-3xl font-semibold text-[#0A1628]">{monthStats.onTime}</p>
          <p className="text-xs text-[#7B8CA3] mt-1">Punctual arrivals</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-[#5C6F85]">Late</span>
            <span className="w-9 h-9 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center"><TrendingUp size={18} /></span>
          </div>
          <p className="text-3xl font-semibold text-[#0A1628]">{monthStats.late}</p>
          <p className="text-xs text-[#7B8CA3] mt-1">Late arrivals</p>
        </div>
      </div>

      {/* Recent notifications */}
      <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft">
        <div className="px-6 py-5 border-b border-[#EDF1F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-[#5C6F85]" />
            <h3 className="font-semibold text-[#0A1628]">Recent notifications</h3>
          </div>
          <Link href="/teacher/notifications" className="text-sm text-emerald font-medium hover:underline">
            View all
          </Link>
        </div>
        <div className="divide-y divide-[#EDF1F5]">
          {loading ? (
            <div className="p-6 text-sm text-[#7B8CA3]">Loading...</div>
          ) : recentNotifs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#5C6F85]">No notifications yet.</p>
              <p className="text-xs text-[#8A9AB0] mt-1">You&apos;ll see sign-in confirmations and updates here.</p>
            </div>
          ) : (
            recentNotifs.map((n) => (
              <div key={n.id} className="px-6 py-4 flex items-start gap-3">
                <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${n.is_read ? "bg-[#D0D9E4]" : "bg-emerald"}`} />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${n.is_read ? "text-[#5C6F85]" : "text-[#1A2433] font-medium"}`}>{n.title}</p>
                  <p className="text-xs text-[#7B8CA3] mt-0.5 line-clamp-2">{n.message}</p>
                </div>
                <span className="text-[11px] text-[#9AA9BA] whitespace-nowrap flex-shrink-0">
                  {new Date(n.created_at).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
