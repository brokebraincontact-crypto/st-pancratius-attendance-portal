"use client";

import { useEffect, useState, useRef } from "react";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { detectImage, randomFileId } from "@/lib/security";
import { getCurrentPosition } from "@/lib/geo";
import { friendlyError } from "@/lib/utils";
import { defaultSiteContent, mergeSiteContent, type SiteContent } from "@/lib/site-content";
import {
  Save, Loader2, MapPin, Clock, Shield, UserPlus, Copy, CheckCircle2,
  LocateFixed, Info, Palette, Type, Image as ImageIcon, ToggleLeft, ToggleRight, Upload
} from "lucide-react";
import { toast } from "sonner";

const COLOR_PRESETS = [
  { name: "Navy and gold", primary: "#0F2340", accent: "#C9A227" },
  { name: "Evergreen and champagne", primary: "#123B34", accent: "#D6B76A" },
  { name: "Charcoal and copper", primary: "#252932", accent: "#C77B45" },
  { name: "Midnight and teal", primary: "#102A43", accent: "#55C7B5" },
];

export default function AdminSettingsPage() {
  const { admin, profile } = useAuthContext();
  const isSuper = profile?.role === "super_admin" || !!admin?.is_super_admin;
  const logoInputRef = useRef<HTMLInputElement>(null);
  const heroInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingContent, setSavingContent] = useState(false);
  const [locating, setLocating] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerUrl, setBannerUrl] = useState("");

  const [schoolName, setSchoolName] = useState("ST PANCRATIUS SECONDARY SCHOOL EBE");
  const [schoolAddress, setSchoolAddress] = useState("Ebe, Enugu State, Nigeria");
  const [lat, setLat] = useState<string>("6.484145");
  const [lng, setLng] = useState<string>("7.382007");
  const [radius, setRadius] = useState<string>("500");
  const [lateTime, setLateTime] = useState("08:00");
  const [geofenceEnabled, setGeofenceEnabled] = useState(false);

  const [content, setContent] = useState<SiteContent>(defaultSiteContent);

  // Invite
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const { data, error } = await supabase.from("site_settings").select("key,value");
        if (error) throw error;
        const map: Record<string, unknown> = {};
        for (const row of (data as { key: string; value: unknown }[]) || []) {
          map[row.key] = row.value;
        }
        const s = (v: unknown, fallback: string) => {
          if (v === null || v === undefined) return fallback;
          if (typeof v === "string") return v.replace(/^"|"$/g, "");
          return String(v);
        };
        if (map.school_name_full) setSchoolName(s(map.school_name_full, schoolName));
        if (map.school_address) setSchoolAddress(s(map.school_address, schoolAddress));
        if (map.school_lat !== null && map.school_lat !== undefined && String(map.school_lat) !== "null") setLat(String(map.school_lat));
        if (map.school_lng !== null && map.school_lng !== undefined && String(map.school_lng) !== "null") setLng(String(map.school_lng));
        if (map.school_radius_meters !== null && map.school_radius_meters !== undefined) setRadius(String(map.school_radius_meters));
        if (map.late_time) setLateTime(s(map.late_time, "08:00"));
        setGeofenceEnabled(true);
        if (map.banner_image_url) setBannerUrl(s(map.banner_image_url, ""));

        if (map.site_content && typeof map.site_content === "object") {
          setContent(mergeSiteContent(map.site_content));
        } else {
          // seed from existing values
          setContent((c) => ({
            ...c,
            school_name_full: s(map.school_name_full, c.school_name_full),
          }));
        }
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setC<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    setContent((c) => ({ ...c, [key]: value }));
  }

  async function saveAttendanceSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!isSuper) { toast.error("Only the primary administrator can change portal settings."); return; }
    setSaving(true);
    try {
      const latNum = lat.trim() === "" ? null : Number(lat);
      const lngNum = lng.trim() === "" ? null : Number(lng);
      const radiusNum = Math.max(20, Number(radius) || 150);

      if (latNum !== null && (isNaN(latNum) || latNum < -90 || latNum > 90)) throw new Error("Latitude must be between -90 and 90.");
      if (lngNum !== null && (isNaN(lngNum) || lngNum < -180 || lngNum > 180)) throw new Error("Longitude must be between -180 and 180.");
      if (!/^\d{2}:\d{2}$/.test(lateTime)) throw new Error("Late time must be in HH:MM format (e.g. 08:00).");

      const rows = [
        { key: "school_name_full", value: schoolName.trim() },
        { key: "school_address", value: schoolAddress.trim() },
        { key: "school_lat", value: latNum },
        { key: "school_lng", value: lngNum },
        { key: "school_radius_meters", value: radiusNum },
        { key: "late_time", value: lateTime },
        { key: "geofence_enabled", value: true },
      ];

      for (const row of rows) {
        const { error } = await supabase
          .from("site_settings")
          .upsert({ key: row.key, value: row.value as unknown }, { onConflict: "key" });
        if (error) throw error;
      }

      // also keep site_content school name in sync
      const nextContent = { ...content, school_name_full: schoolName.trim() };
      setContent(nextContent);
      await supabase.from("site_settings").upsert({ key: "site_content", value: nextContent as unknown }, { onConflict: "key" });

      toast.success("Attendance settings saved");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveSiteContent(e: React.FormEvent) {
    e.preventDefault();
    if (!isSuper) { toast.error("Only the primary administrator can change portal settings."); return; }
    setSavingContent(true);
    try {
      const next = { ...content, school_name_full: content.school_name_full.trim() };
      const { error } = await supabase
        .from("site_settings")
        .upsert({ key: "site_content", value: next as unknown }, { onConflict: "key" });
      if (error) throw error;
      // also sync school_name_full key
      await supabase.from("site_settings").upsert({ key: "school_name_full", value: next.school_name_full as unknown }, { onConflict: "key" });
      setContent(next);
      setSchoolName(next.school_name_full);
      toast.success("Site content saved. The homepage will reflect your changes.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSavingContent(false);
    }
  }

  async function useMyLocation() {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      setLat(pos.lat.toFixed(6));
      setLng(pos.lng.toFixed(6));
      toast.success("Location captured. Don't forget to save settings.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setLocating(false);
    }
  }

  async function uploadSiteImage(kind: "logo" | "hero", file: File) {
    if (!isSuper) { toast.error("Only the primary administrator can change portal settings."); return; }
    if (kind === "logo") setUploadingLogo(true); else setUploadingHero(true);
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Image must be 2 MB or smaller.");
      const kindInfo = await detectImage(file);
      if (!kindInfo) throw new Error("Only JPG, PNG or WebP images are allowed.");
      const path = `site/${kind}-${randomFileId(kindInfo.ext)}`;
      const { error: upErr } = await supabase.storage.from("site-assets").upload(path, file, { upsert: false, contentType: kindInfo.mime });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("site-assets").getPublicUrl(path);
      const url = pub.publicUrl;
      const next = { ...content, [kind === "logo" ? "logo_url" : "hero_image_url"]: url } as SiteContent;
      setContent(next);
      // auto-save
      const { error } = await supabase.from("site_settings").upsert({ key: "site_content", value: next as unknown }, { onConflict: "key" });
      if (error) throw error;
      toast.success(kind === "logo" ? "Logo uploaded and saved." : "Hero image uploaded and saved.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      if (kind === "logo") setUploadingLogo(false); else setUploadingHero(false);
    }
  }

  async function uploadDashboardBanner(file?: File) {
    if (!isSuper) { toast.error("Only the primary administrator can change portal settings."); return; }
    if (!file) return;
    setUploadingBanner(true);
    try {
      if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");
      if (file.size > 8 * 1024 * 1024) throw new Error("Image too large (maximum 8 MB).");
      const objectUrl = URL.createObjectURL(file);
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("Could not read this image.")); img.src = objectUrl;
      });
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, 1800 / image.width);
      const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d"); if (!context) throw new Error("Image processing is not supported in this browser.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not optimize the banner image.")), "image/webp", 0.84));
      const path = `site/dashboard-banner-${Date.now()}.webp`;
      const { error: uploadError } = await supabase.storage.from("site-assets").upload(path, blob, { contentType: "image/webp", upsert: false });
      if (uploadError) throw uploadError;
      const publicUrl = supabase.storage.from("site-assets").getPublicUrl(path).data.publicUrl;
      const { error } = await supabase.from("site_settings").upsert({ key: "banner_image_url", value: publicUrl }, { onConflict: "key" });
      if (error) throw error;
      setBannerUrl(publicUrl);
      try { localStorage.setItem("stp:dashboard-banner", publicUrl); } catch {}
      toast.success("Dashboard banner saved.");
    } catch (err) { toast.error(friendlyError(err)); }
    finally { setUploadingBanner(false); if (bannerInputRef.current) bannerInputRef.current.value = ""; }
  }

  async function removeDashboardBanner() {
    if (!isSuper) { toast.error("Only the primary administrator can change portal settings."); return; }
    try {
      const { error } = await supabase.from("site_settings").upsert({ key: "banner_image_url", value: null }, { onConflict: "key" });
      if (error) throw error;
      setBannerUrl("");
      try { localStorage.removeItem("stp:dashboard-banner"); } catch {}
      toast.success("Dashboard banner removed.");
    } catch (err) { toast.error(friendlyError(err)); }
  }

  async function createInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteCode(null);
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const { data, error } = await supabase.rpc("create_admin_invite", {
        p_email: inviteEmail.trim().toLowerCase(),
        p_name: inviteName.trim() || null,
      });
      if (error) throw error;
      setInviteCode(String(data));
      toast.success("Invite code created");
      setInviteName("");
      setInviteEmail("");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setInviting(false);
    }
  }

  async function copyCode() {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      toast.success("Invite code copied");
    } catch {
      toast.error("Could not copy. Please copy the code manually.");
    }
  }

  return (
    <div className="admin-settings-page p-5 sm:p-8 max-w-6xl mx-auto page-enter">
      <div className="mb-8">
        <p className="text-sm font-medium text-[#B8892E] mb-1">Admin dashboard</p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">Site settings</h1>
        <p className="mt-2 text-[#5C6F85] max-w-2xl">
          Control the website content, appearance, attendance rules, and admin access.
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-10 flex items-center gap-2 text-[#7B8CA3]"><Loader2 size={18} className="animate-spin" /> Loading settings...</div>
      ) : (
        <div className="space-y-6">
          {/* SITE CONTENT */}
          <form onSubmit={saveSiteContent} className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-1">
              <Type size={18} className="text-emerald" />
              <h2 className="font-semibold text-[#0A1628]">Website content</h2>
            </div>
            <p className="text-sm text-[#5C6F85] mb-6">Edit the text shown on the homepage and across the portal.</p>

            <div className="settings-grid grid sm:grid-cols-2 gap-5">
              <div>
                <label className="label">School name (full)</label>
                <input className="input" value={content.school_name_full} onChange={(e) => setC("school_name_full", e.target.value)} />
              </div>
              <div>
                <label className="label">School name (short)</label>
                <input className="input" value={content.school_short_name} onChange={(e) => setC("school_short_name", e.target.value)} />
              </div>
              <div>
                <label className="label">Location line</label>
                <input className="input" value={content.school_location_line} onChange={(e) => setC("school_location_line", e.target.value)} placeholder="Secondary School · Ebe" />
              </div>
              <div>
                <label className="label">Portal tagline</label>
                <input className="input" value={content.portal_tagline} onChange={(e) => setC("portal_tagline", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Hero badge text</label>
                <input className="input" value={content.hero_badge} onChange={(e) => setC("hero_badge", e.target.value)} />
              </div>
              <div>
                <label className="label">Hero title</label>
                <input className="input" value={content.hero_title} onChange={(e) => setC("hero_title", e.target.value)} />
              </div>
              <div>
                <label className="label">Hero title highlight</label>
                <input className="input" value={content.hero_title_highlight} onChange={(e) => setC("hero_title_highlight", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Hero description</label>
                <textarea className="input min-h-[100px] py-3" value={content.hero_description} onChange={(e) => setC("hero_description", e.target.value)} />
              </div>
              <div>
                <label className="label">Teacher card text</label>
                <textarea className="input min-h-[80px] py-3" value={content.teacher_card_text} onChange={(e) => setC("teacher_card_text", e.target.value)} />
              </div>
              <div>
                <label className="label">Admin card text</label>
                <textarea className="input min-h-[80px] py-3" value={content.admin_card_text} onChange={(e) => setC("admin_card_text", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Announcement (optional)</label>
                <input className="input" value={content.announcement} onChange={(e) => setC("announcement", e.target.value)} placeholder="Shown at the top of the homepage" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Footer text</label>
                <input className="input" value={content.footer_text} onChange={(e) => setC("footer_text", e.target.value)} />
                <p className="mt-1 text-xs text-[#7B8CA3]">Use {"{year}"} for the current year.</p>
              </div>
            </div>

            <div className="mt-6">
              <button type="submit" disabled={savingContent} className="btn-primary">
                {savingContent ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                {savingContent ? "Saving..." : "Save site content"}
              </button>
            </div>
          </form>

          {/* APPEARANCE */}
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-1">
              <Palette size={18} className="text-emerald" />
              <h2 className="font-semibold text-[#0A1628]">Appearance & pictures</h2>
            </div>
            <p className="text-sm text-[#5C6F85] mb-6">Customize colors, effects, and images.</p>

            <div className="settings-grid grid sm:grid-cols-2 gap-5">
              <div>
                <label className="label">Primary color</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={content.primary_color} onChange={(e) => setC("primary_color", e.target.value)} className="w-12 h-12 rounded-lg border border-[#D7E1EC] p-1 bg-white" />
                  <input className="input" value={content.primary_color} onChange={(e) => setC("primary_color", e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label">Accent color</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={content.accent_color} onChange={(e) => setC("accent_color", e.target.value)} className="w-12 h-12 rounded-lg border border-[#D7E1EC] p-1 bg-white" />
                  <input className="input" value={content.accent_color} onChange={(e) => setC("accent_color", e.target.value)} />
                </div>
              </div>
            </div>

            <div className="mt-5">
              <p className="label mb-2">Color presets</p>
              <div className="color-presets flex flex-wrap gap-2">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    aria-label={`Apply ${preset.name} palette`}
                    title={preset.name}
                    onClick={() => {
                      setC("primary_color", preset.primary);
                      setC("accent_color", preset.accent);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:border-[#C9A227]/50 hover:bg-white/10"
                  >
                    <span aria-hidden="true" className="flex overflow-hidden rounded-full ring-1 ring-white/20">
                      <span className="h-4 w-4" style={{ backgroundColor: preset.primary }} />
                      <span className="h-4 w-4" style={{ backgroundColor: preset.accent }} />
                    </span>
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 settings-toggle-card rounded-xl p-4">
              <div>
                <p className="text-sm font-medium text-[#1A2433]">Visual effects</p>
                <p className="text-xs text-[#7B8CA3] mt-0.5">Show animated glow effects on the homepage.</p>
              </div>
              <button
                type="button"
                onClick={() => setC("show_effects", !content.show_effects)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${content.show_effects ? "bg-[#D4A853]/15 text-[#edcf7d] border border-[#D4A853]/30" : "bg-white/5 text-white/70 border border-white/10"}`}
              >
                {content.show_effects ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                {content.show_effects ? "On" : "Off"}
              </button>
            </div>

            <div className="settings-grid mt-6 grid sm:grid-cols-2 gap-6">
              <div className="rounded-xl border border-[#EDF1F5] p-4">
                <p className="text-sm font-medium text-[#1A2433] mb-2">School logo</p>
                <div className="settings-image-upload flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl bg-[#F3F6F9] border border-[#E3E8EF] overflow-hidden flex items-center justify-center">
                    {content.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={content.logo_url} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon size={22} className="text-[#9AA9BA]" />
                    )}
                  </div>
                  <div>
                    <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadSiteImage("logo", f); e.target.value = ""; }} />
                    <button type="button" onClick={() => logoInputRef.current?.click()} disabled={uploadingLogo} className="btn-outline !py-2 !px-3 text-sm">
                      {uploadingLogo ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                      {uploadingLogo ? "Uploading..." : "Upload logo"}
                    </button>
                    {content.logo_url && <button type="button" onClick={() => setC("logo_url", "")} className="ml-2 text-xs text-red-600 hover:underline">Remove</button>}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#EDF1F5] p-4">
                <p className="text-sm font-medium text-[#1A2433] mb-2">Hero image (optional)</p>
                <div className="settings-image-upload flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl bg-[#F3F6F9] border border-[#E3E8EF] overflow-hidden flex items-center justify-center">
                    {content.hero_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={content.hero_image_url} alt="Hero" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon size={22} className="text-[#9AA9BA]" />
                    )}
                  </div>
                  <div>
                    <input ref={heroInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadSiteImage("hero", f); e.target.value = ""; }} />
                    <button type="button" onClick={() => heroInputRef.current?.click()} disabled={uploadingHero} className="btn-outline !py-2 !px-3 text-sm">
                      {uploadingHero ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                      {uploadingHero ? "Uploading..." : "Upload image"}
                    </button>
                    {content.hero_image_url && <button type="button" onClick={() => setC("hero_image_url", "")} className="ml-2 text-xs text-red-600 hover:underline">Remove</button>}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-[#EDF1F5] p-4">
              <p className="text-sm font-medium text-[#1A2433] mb-2">Dashboard welcome banner</p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="h-24 sm:h-28 flex-1 rounded-xl overflow-hidden bg-[#0A1628] border border-[#E3E8EF] flex items-center justify-center">
                  {bannerUrl ? <img src={bannerUrl} alt="Dashboard banner preview" className="w-full h-full object-cover" /> : <span className="text-sm text-white/55">No dashboard banner uploaded</span>}
                </div>
                <div className="banner-upload-actions flex items-center gap-2">
                  <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; void uploadDashboardBanner(file); }} />
                  <button type="button" onClick={() => bannerInputRef.current?.click()} disabled={uploadingBanner} className="btn-outline !py-2 !px-3 text-sm">
                    {uploadingBanner ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                    {uploadingBanner ? "Uploading..." : "Upload banner"}
                  </button>
                  {bannerUrl && <button type="button" onClick={() => void removeDashboardBanner()} className="text-xs text-red-600 hover:underline">Remove</button>}
                </div>
              </div>
              <p className="text-xs text-[#7B8CA3] mt-2">Images are resized and optimized before upload. This banner appears on admin and teacher dashboards.</p>
            </div>

            <div className="mt-6">
              <button type="button" onClick={saveSiteContent} disabled={savingContent} className="btn-primary">
                {savingContent ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                {savingContent ? "Saving..." : "Save appearance"}
              </button>
            </div>
          </div>

          {/* ATTENDANCE / GEOFENCE */}
          <form onSubmit={saveAttendanceSettings} className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-1">
              <MapPin size={18} className="text-emerald" />
              <h2 className="font-semibold text-[#0A1628]">Attendance & geofence settings</h2>
            </div>
            <p className="text-sm text-[#5C6F85] mb-6">Control location verification and lateness rules.</p>

            <div className="flex items-center justify-between gap-4 settings-toggle-card rounded-xl p-4 mb-6">
              <div>
                <p className="text-sm font-medium text-[#1A2433]">Geofence (location restriction)</p>
                <p className="text-xs text-[#7B8CA3] mt-0.5">Location enforcement is mandatory. Attendance fails closed until verified school coordinates and radius are configured.</p>
              </div>
              <button
                type="button"
                disabled
                aria-label="Mandatory geofence is enabled"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium bg-[#D4A853]/15 text-[#edcf7d] border border-[#D4A853]/30 cursor-not-allowed"
              >
                {geofenceEnabled ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                {geofenceEnabled ? "On" : "Off"}
              </button>
            </div>

            <div className="settings-grid grid sm:grid-cols-2 gap-5">
              <div>
                <label className="label" htmlFor="schoolName">School name</label>
                <input id="schoolName" className="input" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="schoolAddress">School address</label>
                <input id="schoolAddress" className="input" value={schoolAddress} onChange={(e) => setSchoolAddress(e.target.value)} />
              </div>
            </div>

            <div className="pt-5 mt-5 border-t border-[#EDF1F5]">
              <div className="location-toolbar flex items-center justify-between gap-4 mb-4">
                <div>
                  <p className="text-sm font-medium text-[#1A2433]">School location (geofence)</p>
                  <p className="text-xs text-[#7B8CA3] mt-0.5">Teachers must be within this radius to mark attendance (when geofence is on).</p>
                </div>
                <button type="button" onClick={useMyLocation} disabled={locating} className="btn-outline !py-2 !px-3 text-sm whitespace-nowrap">
                  {locating ? <Loader2 size={15} className="animate-spin" /> : <LocateFixed size={15} />}
                  {locating ? "Getting location..." : "Use my current location"}
                </button>
              </div>

              <div className="settings-grid grid sm:grid-cols-3 gap-5">
                <div>
                  <label className="label" htmlFor="lat">Latitude</label>
                  <input id="lat" className="input" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="e.g. 6.5244" />
                </div>
                <div>
                  <label className="label" htmlFor="lng">Longitude</label>
                  <input id="lng" className="input" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="e.g. 7.5186" />
                </div>
                <div>
                  <label className="label" htmlFor="radius">Allowed radius (meters)</label>
                  <input id="radius" type="number" min={20} className="input" value={radius} onChange={(e) => setRadius(e.target.value)} placeholder="150" />
                </div>
              </div>
              <p className="mt-2 text-xs text-[#7B8CA3] flex items-start gap-1.5">
                <Info size={13} className="mt-0.5 flex-shrink-0" />
                Tip: when you’re at the school, click &quot;Use my current location&quot;, save, then turn Geofence ON.
              </p>
            </div>

            <div className="pt-5 mt-5 border-t border-[#EDF1F5]">
              <div className="max-w-xs">
                <label className="label" htmlFor="lateTime">Late time (24-hour)</label>
                <div className="relative">
                  <Clock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B8CA3]" />
                  <input id="lateTime" type="time" className="input !pl-9" value={lateTime} onChange={(e) => setLateTime(e.target.value)} />
                </div>
                <p className="mt-1.5 text-xs text-[#7B8CA3]">Teachers who sign in after this time are marked late.</p>
              </div>
            </div>

            <div className="mt-6">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                {saving ? "Saving..." : "Save attendance settings"}
              </button>
            </div>
          </form>

          {/* ADMIN ACCESS */}
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-1">
              <Shield size={18} className="text-[#B8892E]" />
              <h2 className="font-semibold text-[#0A1628]">Admin access</h2>
            </div>
            <p className="text-sm text-[#5C6F85] mb-6">
              Only the primary administrator can invite another administrator. Teacher accounts cannot be used as administrator accounts.
            </p>

            {!isSuper ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Only the primary administrator can create administrator invites.
              </div>
            ) : (
              <form onSubmit={createInvite} className="space-y-4">
                <div className="settings-grid grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label" htmlFor="inviteName">Admin name (optional)</label>
                    <input id="inviteName" className="input" value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Full name" />
                  </div>
                  <div>
                    <label className="label" htmlFor="inviteEmail">Admin email</label>
                    <input id="inviteEmail" type="email" required className="input" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="admin@example.com" />
                  </div>
                </div>
                <button type="submit" disabled={inviting} className="btn-gold">
                  {inviting ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={18} />}
                  {inviting ? "Creating invite..." : "Create admin invite"}
                </button>
              </form>
            )}

            {inviteCode && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-medium text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 size={16} /> Invite code created
                </p>
                <p className="text-sm text-emerald-800 mt-1">Share this code with the new admin. They&apos;ll use it on the &quot;Admin access&quot; page.</p>
                <div className="mt-3 flex items-center gap-3">
                  <div className="font-mono text-2xl tracking-[0.25em] font-semibold text-[#0A1628] bg-white border border-emerald-200 rounded-xl px-4 py-2">
                    {inviteCode}
                  </div>
                  <button onClick={copyCode} className="btn-outline !py-2.5 !px-3 text-sm">
                    <Copy size={15} /> Copy
                  </button>
                </div>
                <p className="text-xs text-emerald-700 mt-3">This code expires in 24 hours.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
