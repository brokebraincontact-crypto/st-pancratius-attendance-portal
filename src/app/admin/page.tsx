"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { todayISODateLagos, formatTime, formatDateLong } from "@/lib/utils";
import type { TeacherAttendance, Teacher } from "@/lib/types";
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  UserCheck,
  CalendarDays,
} from "lucide-react";

export default function AdminOverviewPage() {
  const { profile, admin } = useAuthContext();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [todayRecords, setTodayRecords] = useState<TeacherAttendance[]>([]);
  const [loading, setLoading] = useState(true);

  const name = admin?.full_name || profile?.full_name || "Admin";
  const firstName = name.split(" ")[0];
  const today = todayISODateLagos();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [tRes, aRes] = await Promise.all([
          supabase.from("teachers").select("*").order("full_name", { ascending: true }),
          supabase
            .from("teacher_attendance")
            .select("*")
            .eq("date", today)
            .order("sign_in_time", { ascending: false }),
        ]);
        setTeachers((tRes.data as Teacher[]) || []);
        setTodayRecords((aRes.data as TeacherAttendance[]) || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [today]);

  const signedIn = todayRecords.filter((r) => r.sign_in_time);
  const late = todayRecords.filter((r) => r.is_late);
  const notSignedInCount = Math.max(0, teachers.length - signedIn.length);

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-medium text-[#B8892E] mb-1">Admin dashboard</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">
            Welcome, {firstName}.
          </h1>
          <p className="mt-2 text-[#5C6F85]">{formatDateLong(new Date().toISOString())}</p>
        </div>
        <div className="inline-flex items-center gap-2 text-sm text-[#5C6F85] bg-white border border-[#E8EDF3] px-4 py-2 rounded-full">
          <CalendarDays size={16} className="text-emerald" />
          {today}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard icon={<Users size={20} />} iconClass="bg-[#EEF4FF] text-[#3B7DDD]" label="Total teachers" value={loading ? "—" : teachers.length} />
        <StatCard icon={<CheckCircle2 size={20} />} iconClass="bg-emerald-pale text-emerald" label="Signed in today" value={loading ? "—" : signedIn.length} />
        <StatCard icon={<AlertTriangle size={20} />} iconClass="bg-orange-50 text-orange-600" label="Late today" value={loading ? "—" : late.length} />
        <StatCard icon={<Clock size={20} />} iconClass="bg-amber-50 text-amber-700" label="Not signed in" value={loading ? "—" : notSignedInCount} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Today's attendance */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E8EDF3] shadow-soft">
          <div className="px-6 py-5 border-b border-[#EDF1F5] flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#0A1628]">Today&apos;s attendance</h2>
              <p className="text-sm text-[#5C6F85] mt-0.5">Teachers who have signed in today.</p>
            </div>
            <Link href="/admin/attendance" className="text-sm text-emerald font-medium hover:underline inline-flex items-center gap-1">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[#6B7E93] border-b border-[#EDF1F5]">
                  <th className="px-6 py-3 font-medium">Teacher</th>
                  <th className="px-6 py-3 font-medium">Sign in</th>
                  <th className="px-6 py-3 font-medium">Sign out</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F5]">
                {loading ? (
                  <tr><td colSpan={4} className="px-6 py-10 text-center text-[#7B8CA3]">Loading...</td></tr>
                ) : todayRecords.length === 0 ? (
                  <tr><td colSpan={4} className="px-6 py-10 text-center text-[#7B8CA3]">No attendance records yet today.</td></tr>
                ) : (
                  todayRecords.slice(0, 8).map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAFBFC]">
                      <td className="px-6 py-3.5">
                        <div>
                          <p className="font-medium text-[#1A2433]">{r.teacher_name || "Teacher"}</p>
                          <p className="text-xs text-[#7B8CA3]">{r.teacher_email}</p>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatTime(r.sign_in_time)}</td>
                      <td className="px-6 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatTime(r.sign_out_time)}</td>
                      <td className="px-6 py-3.5">
                        <StatusPill isLate={r.is_late} signedIn={!!r.sign_in_time} signedOut={!!r.sign_out_time} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick actions */}
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#0A1628] text-white p-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-gold/15 blur-[60px] pointer-events-none" />
            <div className="relative">
              <p className="text-sm text-white/55 uppercase tracking-wide">Quick actions</p>
              <h3 className="mt-2 font-serif text-2xl">Manage the portal</h3>
              <div className="mt-6 space-y-3">
                <Link href="/admin/attendance" className="flex items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-3 hover:bg-white/10 transition-colors">
                  <span className="flex items-center gap-3 text-sm"><Clock size={16} className="text-[#3DD6A3]" /> Attendance records</span>
                  <ArrowRight size={16} className="text-white/40" />
                </Link>
                <Link href="/admin/teachers" className="flex items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-3 hover:bg-white/10 transition-colors">
                  <span className="flex items-center gap-3 text-sm"><UserCheck size={16} className="text-[#3DD6A3]" /> Teacher profiles</span>
                  <ArrowRight size={16} className="text-white/40" />
                </Link>
                <Link href="/admin/settings" className="flex items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-3 hover:bg-white/10 transition-colors">
                  <span className="flex items-center gap-3 text-sm"><Users size={16} className="text-gold-light" /> School settings</span>
                  <ArrowRight size={16} className="text-white/40" />
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
            <h3 className="font-semibold text-[#0A1628] mb-2">School</h3>
            <p className="text-sm text-[#5C6F85]">ST PANCRATIUS SECONDARY SCHOOL EBE</p>
            <p className="text-xs text-[#8A9AB0] mt-1">Ebe, Enugu State, Nigeria</p>
            <div className="mt-4 pt-4 border-t border-[#EDF1F5] text-xs text-[#7B8CA3] space-y-1.5">
              <p><span className="text-[#5C6F85]">Portal:</span> Staff Attendance</p>
              <p><span className="text-[#5C6F85]">Signed in as:</span> {admin?.email || "—"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, iconClass, label, value }: { icon: React.ReactNode; iconClass: string; label: string; value: number | string }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-[#5C6F85]">{label}</span>
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconClass}`}>{icon}</span>
      </div>
      <p className="text-3xl font-semibold text-[#0A1628]">{value}</p>
    </div>
  );
}

function StatusPill({ isLate, signedIn, signedOut }: { isLate: boolean; signedIn: boolean; signedOut: boolean }) {
  if (!signedIn) return <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">Not signed in</span>;
  if (isLate) return <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-orange-50 text-orange-700">Late</span>;
  if (signedOut) return <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">Completed</span>;
  return <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">On time</span>;
}
