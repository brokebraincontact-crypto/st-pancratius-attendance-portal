"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { todayISODateLagos, formatTime, formatDate } from "@/lib/utils";
import type { TeacherAttendance } from "@/lib/types";
import { CalendarDays, Search, Loader2, Download } from "lucide-react";

export default function AdminAttendancePage() {
  const [records, setRecords] = useState<TeacherAttendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(todayISODateLagos());
  const [mode, setMode] = useState<"day" | "all">("day");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let q = supabase
        .from("teacher_attendance")
        .select("*")
        .order("date", { ascending: false })
        .order("sign_in_time", { ascending: false });
      if (mode === "day") {
        q = q.eq("date", date);
      } else {
        q = q.limit(200);
      }
      const { data, error } = await q;
      if (error) throw error;
      setRecords((data as TeacherAttendance[]) || []);
    } finally {
      setLoading(false);
    }
  }, [date, mode]);

  useEffect(() => { load(); }, [load]);

  const filtered = records.filter((r) => {
    if (!query.trim()) return true;
    const hay = `${r.teacher_name || ""} ${r.teacher_email || ""}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  });

  const signedIn = filtered.filter((r) => r.sign_in_time).length;
  const late = filtered.filter((r) => r.is_late).length;
  const completed = filtered.filter((r) => r.sign_out_time).length;

  function exportCsv() {
    const header = ["Date", "Teacher Name", "Email", "Sign In", "Sign Out", "Status", "Late Minutes", "Distance (m)", "Face Score"];
    const rows = filtered.map((r) => [
      r.date,
      r.teacher_name || "",
      r.teacher_email || "",
      r.sign_in_time ? new Date(r.sign_in_time).toLocaleString() : "",
      r.sign_out_time ? new Date(r.sign_out_time).toLocaleString() : "",
      r.is_late ? "Late" : r.sign_out_time ? "Completed" : r.sign_in_time ? "On time" : "",
      String(r.late_minutes ?? 0),
      r.sign_in_distance_meters != null ? String(r.sign_in_distance_meters) : "",
      r.face_match_score != null ? String(r.face_match_score) : "",
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${mode === "day" ? date : "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-medium text-[#B8892E] mb-1">Admin dashboard</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">Attendance records</h1>
          <p className="mt-2 text-[#5C6F85]">View and track teacher sign-ins and sign-outs.</p>
        </div>
        <button onClick={exportCsv} className="btn-outline !py-2.5 !px-4 text-sm self-start">
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-4 sm:p-5 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 lg:items-end">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode("day")}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${mode === "day" ? "bg-[#0A1628] text-white" : "bg-[#F3F6F9] text-[#5C6F85] hover:text-[#1A2433]"}`}
            >
              By day
            </button>
            <button
              onClick={() => setMode("all")}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${mode === "all" ? "bg-[#0A1628] text-white" : "bg-[#F3F6F9] text-[#5C6F85] hover:text-[#1A2433]"}`}
            >
              All records
            </button>
          </div>

          {mode === "day" && (
            <div>
              <label className="block text-xs font-medium text-[#5C6F85] mb-1.5">Date</label>
              <div className="relative">
                <CalendarDays size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B8CA3]" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="input !pl-9 !py-2.5 !w-auto"
                />
              </div>
            </div>
          )}

          <div className="flex-1">
            <label className="block text-xs font-medium text-[#5C6F85] mb-1.5">Search teacher</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B8CA3]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or email..."
                className="input !pl-9 !py-2.5"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <MiniStat label="Records" value={filtered.length} />
        <MiniStat label="Signed in" value={signedIn} />
        <MiniStat label="Late" value={late} accent="orange" />
        <MiniStat label="Signed out" value={completed} accent="green" />
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[#6B7E93] border-b border-[#EDF1F5] bg-[#FAFBFC]">
                <th className="px-5 py-3.5 font-medium">Teacher</th>
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Sign in</th>
                <th className="px-5 py-3.5 font-medium">Sign out</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Distance</th>
                <th className="px-5 py-3.5 font-medium">Face match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F5]">
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-[#7B8CA3]"><span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading...</span></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-[#7B8CA3]">No attendance records found.</td></tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAFBFC]">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#1A2433] whitespace-nowrap">{r.teacher_name || "—"}</p>
                      <p className="text-xs text-[#7B8CA3]">{r.teacher_email || "—"}</p>
                    </td>
                    <td className="px-5 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="px-5 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatTime(r.sign_in_time)}</td>
                    <td className="px-5 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatTime(r.sign_out_time)}</td>
                    <td className="px-5 py-3.5">
                      {r.is_late ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-orange-50 text-orange-700">Late ({r.late_minutes}m)</span>
                      ) : r.sign_out_time ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">Completed</span>
                      ) : r.sign_in_time ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">On time</span>
                      ) : (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-[#5C6F85] whitespace-nowrap">
                      {r.sign_in_distance_meters != null ? `${r.sign_in_distance_meters}m` : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#5C6F85] whitespace-nowrap">
                      {r.face_match_score != null ? `${r.face_match_score}%` : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: number; accent?: "orange" | "green" }) {
  const color = accent === "orange" ? "text-orange-600" : accent === "green" ? "text-emerald" : "text-[#0A1628]";
  return (
    <div className="rounded-xl bg-white border border-[#E8EDF3] p-4">
      <p className="text-xs text-[#7B8CA3] uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-semibold mt-1 ${color}`}>{value}</p>
    </div>
  );
}
