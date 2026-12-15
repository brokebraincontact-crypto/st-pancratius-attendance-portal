"use client";

import { useEffect, useRef, useState } from "react";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { Camera, Save, Loader2, UserRound, MapPin, LockKeyhole } from "lucide-react";
import { toast } from "sonner";

export default function AdminProfilePage() {
  const { admin, email, userId, refresh } = useAuthContext();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState("");
  const [fullName, setFullName] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    setFullName(admin?.full_name || [admin?.first_name, admin?.surname].filter(Boolean).join(" ") || "");
    setLocation(admin?.location || "");
    setPhone(admin?.phone || "");
    setPhoto(admin?.profile_picture_url || admin?.avatar_url || "");
  }, [admin]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!admin) return;
    const normalizedName = fullName.trim().replace(/\s+/g, " ");
    if (!normalizedName) { toast.error("Enter your full name."); return; }
    const [firstName, ...surnameParts] = normalizedName.split(" ");
    setBusy(true);
    try {
      const { error } = await supabase.from("admins").update({
        full_name: normalizedName,
        first_name: firstName,
        surname: surnameParts.join(" ") || null,
        location: location.trim() || null,
        phone: phone.trim() || null,
        profile_picture_url: photo || null,
        avatar_url: photo || null,
        updated_at: new Date().toISOString(),
      }).eq("id", admin.id);
      if (error) throw error;
      await refresh();
      toast.success("Profile saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to save profile");
    } finally { setBusy(false); }
  }

  async function choosePhoto(file?: File) {
    if (!file || !admin || !userId) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file."); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error("Choose an image under 8 MB."); return; }
    setBusy(true);
    try {
      const objectUrl = URL.createObjectURL(file);
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not read this image."));
        img.src = objectUrl;
      });
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, 800 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image processing is unavailable in this browser.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Image conversion failed.")), "image/webp", .84));
      const path = `${userId}/profile-${Date.now()}.webp`;
      const { error } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/webp" });
      if (error) throw error;
      setPhoto(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
      toast.success("Photo ready. Save your profile to apply it.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <section className="p-4 sm:p-8 max-w-4xl mx-auto page-enter">
      <header className="mb-7 sm:mb-8">
        <p className="text-sm text-[#e8c86f] mb-1">Account settings</p>
        <h1 className="font-serif text-3xl sm:text-4xl text-white">My Profile</h1>
        <p className="text-white/55 mt-2">Update your administrator profile. Account access and permissions are protected.</p>
      </header>
      <form onSubmit={save} className="glass p-4 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 mb-7">
          <div className="w-24 h-24 rounded-full overflow-hidden avatar-ring bg-white/5 grid place-items-center text-[#f1d27e] text-2xl flex-shrink-0">
            {photo ? <img src={photo} alt="Admin profile" className="w-full h-full object-cover" /> : <UserRound size={34} />}
          </div>
          <div className="min-w-0 w-full sm:w-auto">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => void choosePhoto(e.target.files?.[0])} />
            <button type="button" className="btn-outline w-full sm:w-auto !px-5 !py-3" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 className="animate-spin" size={17} /> : <Camera size={17} />}
              Change profile picture
            </button>
            <p className="text-xs text-white/45 mt-2">Images are resized to a maximum of 800 px.</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="label sm:col-span-2">Full name
            <input className="input" autoComplete="name" required maxLength={120} value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" />
          </label>
          <label className="label">Phone
            <input className="input" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone number" />
          </label>
          <label className="label">Location
            <input className="input" autoComplete="address-level2" maxLength={120} value={location} onChange={e => setLocation(e.target.value)} placeholder="City, region" />
          </label>
          <label className="label sm:col-span-2">Email · locked
            <div className="mt-2 flex items-center gap-3 min-w-0">
              <LockKeyhole size={16} className="text-[#e8c86f] flex-shrink-0" />
              <input className="input opacity-60" value={email || admin?.email || ""} readOnly aria-readonly="true" />
            </div>
          </label>
        </div>
        <div className="mt-6 p-4 rounded-2xl bg-white/[.04] border border-white/10 text-xs text-white/55 flex items-start gap-3">
          <MapPin size={16} className="text-[#e8c86f] flex-shrink-0 mt-0.5" />
          <span>Your name and picture appear in the dashboard. Your login email and permission level cannot be changed here.</span>
        </div>
        <div className="mt-6">
          <button className="btn-primary w-full sm:w-auto sm:min-w-48" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
            {busy ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>
    </section>
  );
}
