"use client";

import { useEffect, useState, useRef } from "react";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { friendlyError, getInitials, fileNameSafe } from "@/lib/utils";
import { loadFaceModels, getFaceDescriptorFromDataUrl, descriptorToArray } from "@/lib/face";
import { Camera, Save, Loader2, CheckCircle2, AlertTriangle, User, ScanFace, Info } from "lucide-react";
import { toast } from "sonner";

export default function TeacherProfilePage() {
  const { teacher, userId, email, refresh } = useAuthContext();
  const profileInputRef = useRef<HTMLInputElement>(null);
  const faceInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [uploadingProfile, setUploadingProfile] = useState(false);
  const [uploadingFace, setUploadingFace] = useState(false);
  const [faceStatus, setFaceStatus] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    address: "",
    subjects: "",
    streams: "",
  });

  useEffect(() => {
    if (teacher) {
      setForm({
        full_name: teacher.full_name || "",
        phone: teacher.phone || "",
        address: teacher.address || "",
        subjects: teacher.subjects || teacher.subject || "",
        streams: teacher.streams || teacher.class_name || "",
      });
    }
  }, [teacher]);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!teacher) return;
    setSaving(true);
    try {
      const subjects = form.subjects.trim();
      const streams = form.streams.trim();
      const { error } = await supabase
        .from("teachers")
        .update({
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          subjects: subjects,
          streams: streams,
          // keep legacy fields in sync
          subject: subjects.split(",")[0]?.trim() || subjects,
          class_name: streams,
          updated_at: new Date().toISOString(),
        })
        .eq("id", teacher.id);
      if (error) throw error;
      await refresh();
      toast.success("Profile saved");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(kind: "profile" | "face", file: File) {
    if (!teacher || !userId) return;
    if (kind === "profile") setUploadingProfile(true);
    else { setUploadingFace(true); setFaceStatus(null); }

    try {
      if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");
      if (file.size > 6 * 1024 * 1024) throw new Error("Image is too large. Please use an image under 6MB.");

      // For face photo, validate that a face is detectable before saving
      let descriptorArr: number[] | null = null;
      if (kind === "face") {
        setFaceStatus("Checking the photo for a clear face...");
        await loadFaceModels();
        const dataUrl = await fileToDataUrl(file);
        const desc = await getFaceDescriptorFromDataUrl(dataUrl);
        if (!desc) {
          throw new Error("No clear face was detected in this photo. Please upload a clear, front-facing photo with good lighting.");
        }
        descriptorArr = descriptorToArray(desc);
      }

      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${userId}/${kind}-${Date.now()}-${fileNameSafe(file.name || `photo.${ext}`)}`;

      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadErr) throw uploadErr;

      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = pub.publicUrl;

      if (kind === "profile") {
        const { error: upErr } = await supabase
          .from("teachers")
          .update({ profile_photo_url: url, avatar_url: url, updated_at: new Date().toISOString() })
          .eq("id", teacher.id);
        if (upErr) throw upErr;
        // also sync avatar across tables
        await supabase.rpc("set_my_avatar", { p_url: url });
        toast.success("Profile photo updated");
      } else {
        const { error: upErr } = await supabase
          .from("teachers")
          .update({
            face_photo_url: url,
            face_descriptor: descriptorArr,
            updated_at: new Date().toISOString(),
          })
          .eq("id", teacher.id);
        if (upErr) throw upErr;
        setFaceStatus("Face photo saved and face verified successfully.");
        toast.success("Attendance face photo saved");
      }

      await refresh();
    } catch (err) {
      const msg = friendlyError(err);
      if (kind === "face") setFaceStatus(null);
      toast.error(msg);
    } finally {
      if (kind === "profile") setUploadingProfile(false);
      else setUploadingFace(false);
    }
  }

  function fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read the image file."));
      reader.readAsDataURL(file);
    });
  }

  const profilePhoto = teacher?.profile_photo_url || teacher?.avatar_url || null;
  const facePhoto = teacher?.face_photo_url || null;

  return (
    <div className="p-5 sm:p-8 max-w-5xl mx-auto page-enter">
      <div className="mb-8">
        <p className="text-sm font-medium text-emerald mb-1">Teacher dashboard</p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">My profile</h1>
        <p className="mt-2 text-[#5C6F85] max-w-2xl">
          Manage your personal details and the photos used for your profile and attendance verification.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column: photos */}
        <div className="space-y-6">
          {/* Profile photo */}
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
            <div className="flex items-center gap-2 mb-4">
              <User size={18} className="text-[#5C6F85]" />
              <h2 className="font-semibold text-[#0A1628]">Profile photo</h2>
            </div>
            <p className="text-xs text-[#5C6F85] mb-4">This photo appears on your dashboard profile.</p>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-2xl bg-[#F0F4F8] border border-[#E3E8EF] overflow-hidden flex items-center justify-center text-[#5C6F85] text-xl font-semibold flex-shrink-0">
                {profilePhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  getInitials(teacher?.full_name)
                )}
              </div>
              <div>
                <input
                  ref={profileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadPhoto("profile", f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => profileInputRef.current?.click()}
                  disabled={uploadingProfile}
                  className="btn-outline !py-2.5 !px-4 text-sm"
                >
                  {uploadingProfile ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                  {uploadingProfile ? "Uploading..." : "Change photo"}
                </button>
                <p className="text-[11px] text-[#8A9AB0] mt-2">JPG or PNG, max 6MB.</p>
              </div>
            </div>
          </div>

          {/* Attendance face photo */}
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
            <div className="flex items-center gap-2 mb-4">
              <ScanFace size={18} className="text-emerald" />
              <h2 className="font-semibold text-[#0A1628]">Attendance face photo</h2>
            </div>
            <p className="text-xs text-[#5C6F85] mb-4">
              This photo is used for face recognition when you sign in or sign out. Use a clear, front-facing photo.
            </p>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-2xl bg-[#F0F4F8] border border-[#E3E8EF] overflow-hidden flex items-center justify-center text-[#9AA9BA] flex-shrink-0">
                {facePhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={facePhoto} alt="Attendance face" className="w-full h-full object-cover" />
                ) : (
                  <ScanFace size={32} />
                )}
              </div>
              <div>
                <input
                  ref={faceInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadPhoto("face", f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => faceInputRef.current?.click()}
                  disabled={uploadingFace}
                  className="btn-primary !py-2.5 !px-4 text-sm"
                >
                  {uploadingFace ? <Loader2 size={16} className="animate-spin" /> : <ScanFace size={16} />}
                  {uploadingFace ? "Processing..." : facePhoto ? "Update face photo" : "Upload face photo"}
                </button>
                <p className="text-[11px] text-[#8A9AB0] mt-2">Clear front-facing photo.</p>
              </div>
            </div>

            {facePhoto && !uploadingFace && (
              <div className="mt-4 flex items-start gap-2 text-xs text-emerald bg-emerald-pale rounded-lg px-3 py-2">
                <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" />
                <span>Face photo is enrolled for attendance verification.</span>
              </div>
            )}
            {!facePhoto && !uploadingFace && (
              <div className="mt-4 flex items-start gap-2 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2 border border-amber-100">
                <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
                <span>You must upload a face photo before you can mark attendance.</span>
              </div>
            )}
            {faceStatus && (
              <div className="mt-4 flex items-start gap-2 text-xs text-[#5C6F85] bg-[#F7F9FB] rounded-lg px-3 py-2 border border-[#EDF1F5]">
                <Info size={14} className="mt-0.5 flex-shrink-0" />
                <span>{faceStatus}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right column: details form */}
        <div className="lg:col-span-2">
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6 sm:p-7">
            <h2 className="font-semibold text-[#0A1628] mb-1">Personal details</h2>
            <p className="text-sm text-[#5C6F85] mb-6">
              These details appear on your dashboard and in the admin&apos;s teacher records.
            </p>

            <form onSubmit={saveProfile} className="space-y-5">
              <div>
                <label className="label" htmlFor="full_name">Full name</label>
                <input
                  id="full_name"
                  className="input"
                  value={form.full_name}
                  onChange={(e) => set("full_name", e.target.value)}
                  placeholder="Your full name"
                  required
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="label" htmlFor="email">Email address</label>
                  <input
                    id="email"
                    className="input bg-[#F7F9FB] text-[#6B7E93]"
                    value={email || ""}
                    disabled
                    readOnly
                  />
                  <p className="mt-1 text-xs text-[#8A9AB0]">Email is linked to your account.</p>
                </div>
                <div>
                  <label className="label" htmlFor="phone">Phone number</label>
                  <input
                    id="phone"
                    className="input"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="e.g. 08012345678"
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="subjects">Subject(s)</label>
                <input
                  id="subjects"
                  className="input"
                  value={form.subjects}
                  onChange={(e) => set("subjects", e.target.value)}
                  placeholder="e.g. Mathematics, Further Mathematics"
                />
                <p className="mt-1 text-xs text-[#8A9AB0]">Separate multiple subjects with commas.</p>
              </div>

              <div>
                <label className="label" htmlFor="streams">Classes / streams you teach</label>
                <input
                  id="streams"
                  className="input"
                  value={form.streams}
                  onChange={(e) => set("streams", e.target.value)}
                  placeholder="e.g. JSS2A, SS1B, SS3A"
                />
              </div>

              <div>
                <label className="label" htmlFor="address">Location (address)</label>
                <input
                  id="address"
                  className="input"
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="e.g. Ebe, Enugu State"
                />
              </div>

              <div className="pt-2 flex items-center gap-4">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                  {saving ? "Saving..." : "Save changes"}
                </button>
                <p className="text-xs text-[#7B8CA3]">Changes are reflected in the admin dashboard.</p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
