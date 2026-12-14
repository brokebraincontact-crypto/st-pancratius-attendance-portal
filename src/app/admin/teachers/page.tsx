"use client";

import { useEffect, useState } from "react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Teacher } from "@/lib/types";
import { getInitials, formatDate, friendlyError } from "@/lib/utils";
import {
  Search, Loader2, X, Mail, Phone, MapPin, BookOpen, Users, ScanFace,
  CheckCircle2, UserPlus, Trash2, Ban, UserCheck, Eye, EyeOff
} from "lucide-react";
import { toast } from "sonner";

function makeTempClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );
}

export default function AdminTeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Teacher | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    subjects: "",
    streams: "",
    address: "",
    password: "",
  });
  const [creating, setCreating] = useState(false);
  const [showPw, setShowPw] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("teachers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setTeachers((data as Teacher[]) || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = teachers.filter((t) => {
    if (!query.trim()) return true;
    const hay = `${t.full_name || ""} ${t.email || ""} ${t.subjects || t.subject || ""} ${t.streams || t.class_name || ""}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  });

  function setFormField<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function createTeacher(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    setCreating(true);
    try {
      const email = form.email.trim().toLowerCase();
      const meta = {
        role: "teacher",
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        subjects: form.subjects.trim(),
        subject: form.subjects.split(",")[0]?.trim() || "",
        streams: form.streams.trim(),
        class_name: form.streams.trim(),
      };

      // Use a temp client so admin session is not replaced
      const temp = makeTempClient();
      const { data, error: signUpError } = await temp.auth.signUp({
        email,
        password: form.password,
        options: { data: meta },
      });

      let userId: string | null = data?.user?.id ?? null;

      // If account already exists in auth, we still create/link the teacher row
      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        if (!(msg.includes("already") || msg.includes("registered") || msg.includes("exists"))) {
          throw signUpError;
        }
        // Existing auth user - try to find teacher row or create without user_id
        userId = null;
      }

      // Upsert teacher row by email (admin has permission)
      const { data: existing } = await supabase
        .from("teachers")
        .select("id")
        .ilike("email", email)
        .maybeSingle();

      const payload = {
        email,
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        subjects: form.subjects.trim() || null,
        subject: form.subjects.split(",")[0]?.trim() || null,
        streams: form.streams.trim() || null,
        class_name: form.streams.trim() || null,
        user_id: userId,
        is_disabled: false,
        updated_at: new Date().toISOString(),
      };

      if (existing?.id) {
        const { error } = await supabase.from("teachers").update(payload).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("teachers").insert(payload);
        if (error) throw error;
      }

      toast.success("Teacher account created.");
      setShowCreate(false);
      setForm({ full_name: "", email: "", phone: "", subjects: "", streams: "", address: "", password: "" });
      await load();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setCreating(false);
    }
  }

  async function toggleDisable(t: Teacher) {
    const next = !t.is_disabled;
    const reason = next ? "Disabled by administrator" : null;
    if (!confirm(next ? `Disable ${t.full_name || t.email}? They will be signed out and unable to log in.` : `Re-enable ${t.full_name || t.email}?`)) return;
    setBusyId(t.id);
    try {
      const { error } = await supabase
        .from("teachers")
        .update({
          is_disabled: next,
          disabled_at: next ? new Date().toISOString() : null,
          disabled_reason: reason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", t.id);
      if (error) throw error;
      toast.success(next ? "Teacher disabled." : "Teacher enabled.");
      if (selected?.id === t.id) setSelected({ ...selected, is_disabled: next });
      await load();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteTeacher(t: Teacher) {
    if (!confirm(`Permanently delete ${t.full_name || t.email}'s profile and attendance records? This cannot be undone.`)) return;
    setBusyId(t.id);
    try {
      const email = (t.email || "").toLowerCase();

      // Add to blocked list so they can't re-register
      const { data: settingsRow } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "blocked_teacher_emails")
        .maybeSingle();
      let list: string[] = [];
      if (settingsRow?.value && Array.isArray(settingsRow.value)) list = settingsRow.value as string[];
      if (email && !list.includes(email)) list.push(email);
      await supabase.from("site_settings").upsert({ key: "blocked_teacher_emails", value: list }, { onConflict: "key" });

      // Delete attendance and notifications then teacher
      await supabase.from("teacher_attendance").delete().eq("teacher_id", t.id);
      await supabase.from("notifications").delete().eq("teacher_id", t.id);
      const { error } = await supabase.from("teachers").delete().eq("id", t.id);
      if (error) throw error;

      toast.success("Teacher deleted.");
      if (selected?.id === t.id) setSelected(null);
      await load();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-medium text-[#B8892E] mb-1">Admin dashboard</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">Teachers</h1>
          <p className="mt-2 text-[#5C6F85] max-w-2xl">
            View, create, disable, or remove teacher accounts. Teachers manage their own profile details.
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary self-start">
          <UserPlus size={18} /> Create teacher account
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-4 sm:p-5 mb-6">
        <div className="flex flex-col sm:flex-row gap-4 sm:items-end sm:justify-between">
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-medium text-[#5C6F85] mb-1.5">Search</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B8CA3]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, subject..."
                className="input !pl-9 !py-2.5"
              />
            </div>
          </div>
          <div className="text-sm text-[#5C6F85]">
            <span className="font-semibold text-[#0A1628]">{filtered.length}</span> teacher{filtered.length === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[#6B7E93] border-b border-[#EDF1F5] bg-[#FAFBFC]">
                <th className="px-5 py-3.5 font-medium">Teacher</th>
                <th className="px-5 py-3.5 font-medium">Subject(s)</th>
                <th className="px-5 py-3.5 font-medium">Classes</th>
                <th className="px-5 py-3.5 font-medium">Phone</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F5]">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-[#7B8CA3]"><span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading...</span></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-[#7B8CA3]">No teachers found.</td></tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAFBFC]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#0A1628] text-white flex items-center justify-center text-xs font-semibold overflow-hidden flex-shrink-0">
                          {t.profile_photo_url || t.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={t.profile_photo_url || t.avatar_url || ""} alt={t.full_name || "Teacher"} className="w-full h-full object-cover" />
                          ) : (
                            getInitials(t.full_name)
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-[#1A2433] whitespace-nowrap">{t.full_name || "—"}</p>
                          <p className="text-xs text-[#7B8CA3]">{t.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#5C6F85]">{t.subjects || t.subject || "—"}</td>
                    <td className="px-5 py-3.5 text-[#5C6F85]">{t.streams || t.class_name || "—"}</td>
                    <td className="px-5 py-3.5 text-[#5C6F85] whitespace-nowrap">{t.phone || "—"}</td>
                    <td className="px-5 py-3.5">
                      {t.is_disabled ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-red-50 px-2.5 py-1 rounded-full">Disabled</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald bg-emerald-50 px-2.5 py-1 rounded-full">Active</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setSelected(t)} className="text-[#5C6F85] hover:text-[#0A1628] p-1.5 rounded-lg hover:bg-[#F3F6F9]" title="View">
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => toggleDisable(t)}
                          disabled={busyId === t.id}
                          className={`p-1.5 rounded-lg ${t.is_disabled ? "text-emerald hover:bg-emerald-50" : "text-amber-700 hover:bg-amber-50"}`}
                          title={t.is_disabled ? "Enable" : "Disable / logout"}
                        >
                          {t.is_disabled ? <UserCheck size={16} /> : <Ban size={16} />}
                        </button>
                        <button
                          onClick={() => deleteTeacher(t)}
                          disabled={busyId === t.id}
                          className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-4 text-xs text-[#7B8CA3]">
        <span className="font-medium text-[#5C6F85]">Disable</span> signs a teacher out and blocks login (recommended for sacked staff). <span className="font-medium text-[#5C6F85]">Delete</span> permanently removes their profile and attendance records.
      </p>

      {/* Create teacher modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#0A1628]/40" onClick={() => setShowCreate(false)} />
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#E8EDF3] max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white/95 backdrop-blur px-6 py-5 border-b border-[#EDF1F5] flex items-center justify-between rounded-t-3xl">
              <div>
                <p className="text-xs font-semibold tracking-wide uppercase text-[#B8892E]">Admin action</p>
                <h2 className="text-xl font-semibold text-[#0A1628] mt-0.5">Create teacher account</h2>
              </div>
              <button onClick={() => setShowCreate(false)} className="w-9 h-9 rounded-xl border border-[#E3E8EF] flex items-center justify-center text-[#5C6F85] hover:bg-[#F7F9FB]">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={createTeacher} className="p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="t_full_name">Full name</label>
                  <input id="t_full_name" required className="input" value={form.full_name} onChange={(e) => setFormField("full_name", e.target.value)} placeholder="Teacher full name" />
                </div>
                <div>
                  <label className="label" htmlFor="t_email">Email address</label>
                  <input id="t_email" type="email" required className="input" value={form.email} onChange={(e) => setFormField("email", e.target.value)} placeholder="teacher@example.com" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="t_phone">Phone</label>
                  <input id="t_phone" className="input" value={form.phone} onChange={(e) => setFormField("phone", e.target.value)} placeholder="080..." />
                </div>
                <div>
                  <label className="label" htmlFor="t_address">Location (address)</label>
                  <input id="t_address" className="input" value={form.address} onChange={(e) => setFormField("address", e.target.value)} placeholder="Ebe, Enugu" />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="t_subjects">Subject(s)</label>
                <input id="t_subjects" className="input" value={form.subjects} onChange={(e) => setFormField("subjects", e.target.value)} placeholder="Mathematics, Physics" />
              </div>
              <div>
                <label className="label" htmlFor="t_streams">Classes / streams</label>
                <input id="t_streams" className="input" value={form.streams} onChange={(e) => setFormField("streams", e.target.value)} placeholder="JSS2A, SS1B" />
              </div>
              <div>
                <label className="label" htmlFor="t_password">Temporary password</label>
                <div className="relative">
                  <input id="t_password" type={showPw ? "text" : "password"} required className="input pr-11" value={form.password} onChange={(e) => setFormField("password", e.target.value)} placeholder="At least 6 characters" />
                  <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7B8CA3] hover:text-[#1A2433]">
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-[#7B8CA3]">Share this password with the teacher so they can sign in.</p>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={18} />}
                  {creating ? "Creating..." : "Create teacher account"}
                </button>
                <button type="button" onClick={() => setShowCreate(false)} className="btn-outline">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#0A1628]/40" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#E8EDF3] max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white/95 backdrop-blur px-6 py-5 border-b border-[#EDF1F5] flex items-center justify-between rounded-t-3xl">
              <div>
                <p className="text-xs font-semibold tracking-wide uppercase text-[#B8892E]">Teacher profile</p>
                <h2 className="text-xl font-semibold text-[#0A1628] mt-0.5">{selected.full_name || "Teacher"}</h2>
                {selected.is_disabled && <p className="text-xs text-red-600 mt-1">This account is disabled.</p>}
              </div>
              <button onClick={() => setSelected(null)} className="w-9 h-9 rounded-xl border border-[#E3E8EF] flex items-center justify-center text-[#5C6F85] hover:bg-[#F7F9FB]">
                <X size={18} />
              </button>
            </div>

            <div className="p-6">
              <div className="flex flex-col sm:flex-row gap-6 mb-6 pb-6 border-b border-[#EDF1F5]">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-[#F0F4F8] border border-[#E3E8EF] overflow-hidden flex items-center justify-center text-[#5C6F85] text-xl font-semibold flex-shrink-0">
                    {selected.profile_photo_url || selected.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selected.profile_photo_url || selected.avatar_url || ""} alt={selected.full_name || "Teacher"} className="w-full h-full object-cover" />
                    ) : (
                      getInitials(selected.full_name)
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-[#5C6F85]">Profile photo</p>
                    <p className="text-xs text-[#8A9AB0] mt-0.5">{selected.profile_photo_url ? "Uploaded" : "Not uploaded"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-[#F0F4F8] border border-[#E3E8EF] overflow-hidden flex items-center justify-center text-[#9AA9BA] flex-shrink-0">
                    {selected.face_photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selected.face_photo_url} alt="Face" className="w-full h-full object-cover" />
                    ) : (
                      <ScanFace size={28} />
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-[#5C6F85]">Attendance face photo</p>
                    <p className={`text-xs mt-0.5 ${selected.face_photo_url ? "text-emerald" : "text-amber-700"}`}>
                      {selected.face_photo_url ? "Enrolled for verification" : "Not enrolled"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Detail icon={<Mail size={16} />} label="Email" value={selected.email} />
                <Detail icon={<Phone size={16} />} label="Phone" value={selected.phone} />
                <Detail icon={<BookOpen size={16} />} label="Subject(s)" value={selected.subjects || selected.subject} />
                <Detail icon={<Users size={16} />} label="Classes / streams" value={selected.streams || selected.class_name} />
                <Detail icon={<MapPin size={16} />} label="Location" value={selected.address} />
                <Detail icon={<CheckCircle2 size={16} />} label="Joined" value={formatDate(selected.created_at)} />
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button onClick={() => toggleDisable(selected)} className={selected.is_disabled ? "btn-primary !py-2.5 !px-4 text-sm" : "btn-outline !py-2.5 !px-4 text-sm"}>
                  {selected.is_disabled ? <><UserCheck size={16} /> Enable account</> : <><Ban size={16} /> Disable / logout</>}
                </button>
                <button onClick={() => deleteTeacher(selected)} className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors">
                  <Trash2 size={16} /> Delete teacher
                </button>
              </div>

              <p className="mt-4 text-xs text-[#8A9AB0] bg-[#F7F9FB] border border-[#EDF1F5] rounded-xl px-4 py-3">
                This profile is read-only for admins. The teacher can update their own details from their dashboard. Disabling blocks login immediately.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
  return (
    <div className="rounded-xl bg-[#F7F9FB] border border-[#EDF1F5] p-4">
      <div className="flex items-center gap-2 text-[#6B7E93] text-xs mb-1.5">
        <span className="text-[#8A9AB0]">{icon}</span>
        {label}
      </div>
      <p className="text-sm text-[#1A2433] break-words">{value || "—"}</p>
    </div>
  );
}
