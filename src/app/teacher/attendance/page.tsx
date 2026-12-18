"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { useAuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { getCurrentPosition } from "@/lib/geo";
import {
  loadFaceModels,
  getFaceDescriptorFromDataUrl,
  compareDescriptors,
  descriptorToArray,
} from "@/lib/face";
import {
  todayISODateLagos,
  formatTime,
  formatDate,
  isLateNow,
  haversineMeters,
  friendlyError,
} from "@/lib/utils";
import type { TeacherAttendance, SchoolSettings } from "@/lib/types";
import {
  MapPin,
  ScanFace,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Camera,
  LogIn,
  LogOut,
  ShieldCheck,
  Info,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

type Step =
  | "idle"
  | "locating"
  | "location_ok"
  | "camera"
  | "verifying"
  | "submitting"
  | "success"
  | "error";

export default function TeacherAttendancePage() {
  const { teacher, userId, email, profile, refresh } = useAuthContext();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [todayRecord, setTodayRecord] = useState<TeacherAttendance | null>(null);
  const [history, setHistory] = useState<TeacherAttendance[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState<Step>("idle");
  const [action, setAction] = useState<"sign_in" | "sign_out">("sign_in");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const accuracyRef = useRef<number | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [modelLoading, setModelLoading] = useState(false);

  const todayDate = todayISODateLagos();

  async function saveAttendancePhoto(dataUrl: string, attemptAction: "sign_in" | "sign_out") {
    if (!userId) throw new Error("Your session has expired. Please sign in again.");
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${userId}/${todayDate}-${attemptAction}-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("attendance-photos").upload(path, blob, { upsert: false, contentType: "image/jpeg" });
    if (error) throw error;
    return path;
  }

  async function logAttempt(status: string, message: string, attemptAction = action, point = coords, distanceMeters = distance, faceScore: number | null = null, photoPath: string | null = null) {
    if (!teacher || !email) return;
    const { error } = await supabase.from("teacher_attendance_logs").insert({
      teacher_id: teacher.id, teacher_email: email.toLowerCase(), full_name: teacher.full_name || profile?.full_name || email,
      action: attemptAction, status, message: accuracyRef.current !== null && accuracyRef.current > 100 ? `${message} Low Accuracy (${Math.round(accuracyRef.current)}m).` : message, lat: point?.lat ?? null, lng: point?.lng ?? null,
      distance_meters: distanceMeters, inside_school: status === "success" ? true : status === "outside-school" ? false : null,
      face_match_score: faceScore, photo_url: photoPath, device_info: typeof navigator !== "undefined" ? navigator.userAgent : null,
    });
    if (error) console.warn("Attendance attempt log failed", error.message);
  }

  const loadData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [attRes, histRes, settingsRes] = await Promise.all([
        supabase
          .from("teacher_attendance")
          .select("*")
          .eq("user_id", userId)
          .eq("date", todayDate)
          .maybeSingle(),
        supabase
          .from("teacher_attendance")
          .select("*")
          .eq("user_id", userId)
          .order("date", { ascending: false })
          .limit(10),
        supabase.from("site_settings").select("key,value"),
      ]);

      setTodayRecord((attRes.data as TeacherAttendance) ?? null);
      setHistory((histRes.data as TeacherAttendance[]) ?? []);

      const map: Record<string, unknown> = {};
      for (const row of (settingsRes.data as { key: string; value: unknown }[]) || []) {
        map[row.key] = row.value;
      }
      const asBool = (v: unknown, fallback: boolean) => {
        if (v === null || v === undefined) return fallback;
        if (typeof v === "boolean") return v;
        if (typeof v === "string") return v === "true";
        return Boolean(v);
      };
      setSettings({
        school_name_full: String(map.school_name_full || "ST PANCRATIUS SECONDARY SCHOOL EBE").replace(/^"|"$/g, ""),
        school_lat: map.school_lat === null || map.school_lat === undefined || map.school_lat === "null" ? 6.484145 : Number(map.school_lat),
        school_lng: map.school_lng === null || map.school_lng === undefined || map.school_lng === "null" ? 7.382007 : Number(map.school_lng),
        school_radius_meters: Number(map.school_radius_meters || 500),
        late_time: String(map.late_time || "08:00").replace(/"/g, ""),
        school_address: String(map.school_address || "Ebe, Enugu State, Nigeria").replace(/"/g, ""),
        allow_teacher_signup: asBool(map.allow_teacher_signup, true),
        geofence_enabled: asBool(map.geofence_enabled, false),
      });
    } finally {
      setLoading(false);
    }
  }, [userId, todayDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Preload face models
  useEffect(() => {
    let cancelled = false;
    setModelLoading(true);
    loadFaceModels()
      .then(() => { if (!cancelled) setModelsReady(true); })
      .catch((e) => { console.warn("Face models failed to load:", e); })
      .finally(() => { if (!cancelled) setModelLoading(false); });
    return () => { cancelled = true; };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function startCamera() {
    stopCamera();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
      audio: false,
    });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
  }

  function captureFrame(): string | null {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.9);
  }

  async function getStoredDescriptor(): Promise<number[] | null> {
    if (!teacher || !email) return null;
    // The dedicated, active Attendance Face template is the matching source of truth.
    const { data: template } = await supabase.from("teacher_face_templates").select("face_descriptor,face_image_url").eq("teacher_id", teacher.id).ilike("teacher_email", email).eq("is_active", true).maybeSingle();
    if (template?.face_descriptor && Array.isArray(template.face_descriptor) && template.face_descriptor.length > 0) return template.face_descriptor as number[];
    const storedFace = template?.face_image_url || teacher.face_photo_url || teacher.attendance_face_url;
    if (storedFace) {
      try {
        let faceImage = storedFace;
        if (!faceImage.startsWith("http")) {
          const { data: signed } = await supabase.storage.from("teacher-faces").createSignedUrl(faceImage, 300);
          if (!signed?.signedUrl) return null;
          faceImage = signed.signedUrl;
        }
        const desc = await getFaceDescriptorFromDataUrl(faceImage);
        if (desc) {
          const arr = descriptorToArray(desc);
          // Save it for next time
          if (teacher?.id) {
            await supabase
              .from("teachers")
              .update({ face_descriptor: arr })
              .eq("id", teacher.id);
            refresh();
          }
          return arr;
        }
      } catch (e) {
        console.warn("Could not compute descriptor from stored face photo:", e);
      }
    }
    return null;
  }

  async function beginAttendance(nextAction: "sign_in" | "sign_out") {
    setErrorMsg("");
    setSuccessMsg("");
    setAction(nextAction);
    setDistance(null);
    setCoords(null);
    accuracyRef.current = null;

    if (!teacher) {
      setErrorMsg("Your teacher profile could not be loaded. Please refresh the page.");
      setStep("error");
      return;
    }
    if (!teacher.face_photo_url && !teacher.attendance_face_url) {
      setErrorMsg("Set up your Attendance Face in Profile before marking attendance.");
      setStep("error");
      await logAttempt("face-fail", "Attendance Face template is not enrolled.", nextAction);
      return;
    }
    if (!settings) {
      setErrorMsg("School settings could not be loaded. Please try again.");
      setStep("error");
      await logAttempt("location-denied", "School geofence settings unavailable.", nextAction);
      return;
    }

    if (settings.school_lat === null || settings.school_lng === null) {
      setErrorMsg("School coordinates are not configured. Contact Admin before marking attendance.");
      setStep("error");
      await logAttempt("location-denied", "School geofence coordinates are not configured.", nextAction);
      return;
    }

    // Step 1: Location
    setStep("locating");
    setStatusMsg("Getting your location. Please allow location access...");
    let dist: number | null = null;
    try {
      const pos = await getCurrentPosition();
      accuracyRef.current = pos.accuracy;
      setCoords({ lat: pos.lat, lng: pos.lng });
      if (settings.school_lat !== null && settings.school_lng !== null) {
        dist = haversineMeters(pos.lat, pos.lng, settings.school_lat, settings.school_lng);
        setDistance(dist);
      }
      if (dist !== null && dist > settings.school_radius_meters) {
        stopCamera();
        setStep("error");
        setErrorMsg(`You are outside school. Distance: ${Math.round(dist)} m away.`);
        await logAttempt("outside-school", `Outside school geofence by ${Math.round(dist)} meters.`, nextAction, {lat: pos.lat, lng: pos.lng}, dist);
        return;
      }
    } catch (err) {
      setStep("error");
      setErrorMsg("Please switch on Location to mark attendance. Attendance only works inside school.");
      await logAttempt("location-denied", friendlyError(err), nextAction);
      return;
    }

    // Step 2: Camera + face
    try {
      setStep("camera");
      setStatusMsg("Location verified. Opening camera for face verification...");
      await startCamera();
    } catch (err) {
      setStep("error");
      setErrorMsg("Camera required for attendance. Allow camera access and try again.");
      await logAttempt("camera-denied", friendlyError(err), nextAction);
    }
  }

  async function captureAndVerify() {
    if (!teacher || !userId || !settings) return;
    if (!coords) {
      setErrorMsg("Location is required. Please try again.");
      setStep("error");
      return;
    }
    setErrorMsg("");

    try {
      setStep("verifying");
      setStatusMsg("Verifying your face. Please look straight at the camera...");

      // Make sure models are ready
      await loadFaceModels();

      // Capture a frame
      const frame = captureFrame();
      if (!frame) throw new Error("Could not capture a photo from the camera. Please try again.");

      // Get descriptor from live capture
      const liveDesc = await getFaceDescriptorFromDataUrl(frame);
      if (!liveDesc) {
        setStep("camera");
        setStatusMsg("No face was detected. Please face the camera clearly with good lighting and try again.");
        const rejectedPhoto = await saveAttendancePhoto(frame, action);
        await logAttempt("face-fail", "Live camera frame did not contain a detectable face.", action, coords, distance, null, rejectedPhoto);
        toast.error("No face detected. Please try again.");
        return;
      }

      // Get stored descriptor
      const storedDesc = await getStoredDescriptor();
      if (!storedDesc) {
        stopCamera();
        setStep("error");
        setErrorMsg("Your Attendance Face could not be processed. Contact Admin to re-enroll.");
        await logAttempt("face-fail", "Stored Attendance Face could not be processed.");
        return;
      }

      const comparison = await compareDescriptors(liveDesc, storedDesc);
      if (!comparison.match) {
        stopCamera();
        setStep("error");
        setErrorMsg("Face did not match your Attendance Face on file. Try again in good light, no cap or sunglasses.");
        const rejectedPhoto = await saveAttendancePhoto(frame, action);
        await logAttempt("face-fail", `Face comparison rejected (${comparison.score}%).`, action, coords, distance, comparison.score, rejectedPhoto);
        return;
      }

      // Preserve the live capture privately for the attendance record.
      const attendancePhotoPath = await saveAttendancePhoto(frame, action);

      // Passed - submit
      setStep("submitting");
      setStatusMsg("Face verified. Saving your attendance...");

      const now = new Date().toISOString();
      const dist = distance ?? null;
      const lateInfo = isLateNow(settings.late_time);

      if (action === "sign_in") {
        const payload = {
          teacher_id: teacher.id,
          user_id: userId,
          teacher_name: teacher.full_name || profile?.full_name || email,
          teacher_email: (teacher.email || email || "").toLowerCase(),
          date: todayDate,
          sign_in_time: now,
          sign_in_lat: coords?.lat ?? null,
          sign_in_lng: coords?.lng ?? null,
          sign_in_distance_meters: dist !== null ? Math.round(dist) : null,
          status: lateInfo.late ? "late" : "present",
          is_late: lateInfo.late,
          late_minutes: lateInfo.minutesLate,
          face_match_score: comparison.score,
          sign_in_photo_url: attendancePhotoPath,
          note: lateInfo.late ? `Signed in late (${lateInfo.minutesLate} min after ${settings.late_time})` : "Signed in on time",
          updated_at: now,
        };

        const { error: upsertErr } = await supabase
          .from("teacher_attendance")
          .insert(payload);
        if (upsertErr) throw upsertErr;
        await logAttempt("success", `Attendance marked at ${formatTime(now)}.`, "sign_in", coords, dist, comparison.score, attendancePhotoPath);

        // Notification
        const notifTitle = lateInfo.late ? "Signed in (Late)" : "Signed in successfully";
        const notifMsg = lateInfo.late
          ? `You signed in at ${formatTime(now)}. You are ${lateInfo.minutesLate} minute(s) late (expected before ${settings.late_time}).`
          : `You signed in at ${formatTime(now)}. You are on time. Have a great day!`;
        await supabase.from("notifications").insert({
          user_id: userId,
          teacher_id: teacher.id,
          title: notifTitle,
          message: notifMsg,
          type: lateInfo.late ? "warning" : "success",
          is_read: false,
          meta: { action: "sign_in", date: todayDate, late: lateInfo.late, late_minutes: lateInfo.minutesLate },
        });

        stopCamera();
        setStep("success");
        setSuccessMsg(
          lateInfo.late
            ? `You signed in at ${formatTime(now)}. You are ${lateInfo.minutesLate} minute(s) late.`
            : `You signed in successfully at ${formatTime(now)}. You are on time.`
        );
        toast.success(lateInfo.late ? "Signed in (late)" : "Signed in successfully");
      } else {
        // sign out
        if (!todayRecord) throw new Error("No sign-in record found for today. Please sign in first.");
        const { error: updateErr } = await supabase
          .from("teacher_attendance")
          .update({
            sign_out_time: now,
            sign_out_lat: coords?.lat ?? null,
            sign_out_lng: coords?.lng ?? null,
            sign_out_distance_meters: dist !== null ? Math.round(dist) : null,
            sign_out_photo_url: attendancePhotoPath,
            updated_at: now,
          })
          .eq("id", todayRecord.id)
          .eq("user_id", userId);
        if (updateErr) throw updateErr;
        await logAttempt("success", `Signed out at ${formatTime(now)}.`, "sign_out", coords, dist, comparison.score, attendancePhotoPath);

        await supabase.from("notifications").insert({
          user_id: userId,
          teacher_id: teacher.id,
          title: "Signed out successfully",
          message: `You signed out at ${formatTime(now)}. Your attendance for today has been recorded.`,
          type: "info",
          is_read: false,
          meta: { action: "sign_out", date: todayDate },
        });

        stopCamera();
        setStep("success");
        setSuccessMsg(`You signed out successfully at ${formatTime(now)}.`);
        toast.success("Signed out successfully");
      }

      await loadData();
    } catch (err) {
      stopCamera();
      setStep("error");
      setErrorMsg(friendlyError(err));
      await logAttempt("failure", friendlyError(err));
    }
  }

  function reset() {
    stopCamera();
    setStep("idle");
    setErrorMsg("");
    setStatusMsg("");
    setSuccessMsg("");
  }

  const signedIn = !!todayRecord?.sign_in_time;
  const signedOut = !!todayRecord?.sign_out_time;

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto page-enter">
      <div className="mb-8">
        <p className="text-sm font-medium text-emerald mb-1">Teacher dashboard</p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0A1628] tracking-[-0.01em]">Mark attendance</h1>
        <p className="mt-2 text-[#5C6F85] max-w-2xl">
          Sign in when you arrive at school and sign out when you leave. Your location and face are verified for every attendance record.
        </p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Left: action panel */}
        <div className="lg:col-span-3 space-y-6">
          {/* Today's status */}
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <p className="text-sm text-[#5C6F85]">Today</p>
                <p className="font-semibold text-[#0A1628]">{formatDate(new Date().toISOString())}</p>
              </div>
              <div className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                !signedIn ? "bg-amber-50 text-amber-700 border-amber-200"
                : signedOut ? "bg-slate-100 text-slate-700 border-slate-200"
                : todayRecord?.is_late ? "bg-orange-50 text-orange-700 border-orange-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}>
                {!signedIn ? "Not signed in" : signedOut ? "Completed" : todayRecord?.is_late ? "Late" : "On time"}
              </div>
            </div>

            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-4 mb-6">
              <div className="rounded-xl bg-[#F7F9FB] border border-[#EDF1F5] p-4">
                <div className="flex items-center gap-2 text-[#5C6F85] text-xs uppercase tracking-wide mb-1">
                  <LogIn size={14} /> Sign in
                </div>
                <p className="text-lg font-semibold text-[#0A1628]">{formatTime(todayRecord?.sign_in_time)}</p>
              </div>
              <div className="rounded-xl bg-[#F7F9FB] border border-[#EDF1F5] p-4">
                <div className="flex items-center gap-2 text-[#5C6F85] text-xs uppercase tracking-wide mb-1">
                  <LogOut size={14} /> Sign out
                </div>
                <p className="text-lg font-semibold text-[#0A1628]">{formatTime(todayRecord?.sign_out_time)}</p>
              </div>
            </div>

            {/* Action buttons */}
            {step === "idle" && (
              <div className="flex flex-wrap gap-3">
                {!signedIn && (
                  <button onClick={() => beginAttendance("sign_in")} className="btn-primary">
                    <LogIn size={18} />
                    Sign in
                  </button>
                )}
                {signedIn && !signedOut && (
                  <button onClick={() => beginAttendance("sign_out")} className="btn-gold">
                    <LogOut size={18} />
                    Sign out
                  </button>
                )}
                {signedIn && signedOut && (
                  <div className="flex items-center gap-2 text-emerald text-sm font-medium">
                    <CheckCircle2 size={18} />
                    You have completed attendance for today.
                  </div>
                )}
              </div>
            )}

            {/* Status / progress */}
            {step !== "idle" && step !== "success" && step !== "error" && (
              <div className="rounded-xl border border-emerald/20 bg-emerald-pale p-4">
                <div className="flex items-start gap-3">
                  <Loader2 size={20} className="text-emerald animate-spin flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-[#0A1628]">
                      {step === "locating" ? "Checking your location..." :
                       step === "camera" ? "Camera ready" :
                       step === "verifying" ? "Verifying your face..." :
                       step === "submitting" ? "Saving attendance..." : "Working..."}
                    </p>
                    <p className="text-sm text-[#5C6F85] mt-0.5">{statusMsg}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Error */}
            {step === "error" && errorMsg && (
              <div className={`rounded-xl border p-4 ${errorMsg === "You are outside the school compound" ? "border-red-300 bg-red-50" : "border-red-200 bg-red-50"}`}>
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${errorMsg === "You are outside the school compound" ? "bg-red-100 text-red-600" : "bg-red-100 text-red-600"}`}>
                    {errorMsg === "You are outside the school compound" ? <MapPin size={20} /> : <XCircle size={20} />}
                  </div>
                  <div className="flex-1">
                    <p className={`font-semibold ${errorMsg === "You are outside the school compound" ? "text-red-800 text-base" : "text-red-800"}`}>
                      {errorMsg === "You are outside the school compound" ? "You are outside the school compound" : "Could not mark attendance"}
                    </p>
                    {errorMsg === "You are outside the school compound" ? (
                      <p className="text-sm text-red-700 mt-1">
                        You must be inside the school premises to mark attendance. Please move closer to the school and try again.
                        {distance !== null && settings?.school_radius_meters ? (
                          <span className="block mt-1 text-red-600/80">
                            Your distance from school: {Math.round(distance)}m (allowed: {settings.school_radius_meters}m).
                          </span>
                        ) : null}
                      </p>
                    ) : (
                      <p className="text-sm text-red-700 mt-1">{errorMsg}</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button onClick={reset} className="btn-outline !py-2 !px-4 text-sm">
                        <RefreshCw size={15} /> Try again
                      </button>
                      {!teacher?.face_photo_url && (
                        <Link href="/teacher/profile" className="btn-primary !py-2 !px-4 text-sm">
                          Go to profile
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Success */}
            {step === "success" && successMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 size={20} />
                  </div>
                  <div>
                    <p className="font-semibold text-emerald-900">Attendance recorded</p>
                    <p className="text-sm text-emerald-800 mt-1">{successMsg}</p>
                    <button onClick={reset} className="mt-3 text-sm font-medium text-emerald underline underline-offset-2">
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Camera panel */}
          {(step === "camera" || step === "verifying") && (
            <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h3 className="font-semibold text-[#0A1628] flex items-center gap-2">
                    <ScanFace size={20} className="text-emerald" />
                    Face verification
                  </h3>
                  <p className="text-sm text-[#5C6F85] mt-1">
                    Position your face in the frame and click &quot;Verify my face&quot;.
                  </p>
                </div>
                {distance !== null && (
                  <span className="text-xs font-medium text-emerald bg-emerald-pale px-3 py-1.5 rounded-full">
                    {Math.round(distance)}m from school
                  </span>
                )}
              </div>

              <div className="viewfinder rounded-2xl overflow-hidden bg-[#0A1628] aspect-[4/3] relative max-w-xl mx-auto">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="corner-bl" />
                <div className="corner-br" />
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/50 backdrop-blur text-white text-xs px-3 py-1.5 rounded-full">
                  Look straight at the camera
                </div>
              </div>
              <canvas ref={canvasRef} className="hidden" />

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  onClick={captureAndVerify}
                  disabled={step === "verifying"}
                  className="btn-primary"
                >
                  {step === "verifying" ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
                  {step === "verifying" ? "Verifying..." : "Verify my face"}
                </button>
                <button onClick={reset} className="btn-outline" disabled={step === "verifying"}>
                  Cancel
                </button>
                {!modelsReady && (
                  <span className="text-xs text-[#7B8CA3]">
                    {modelLoading ? "Loading face recognition..." : "Face recognition not loaded yet."}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* History */}
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft">
            <div className="px-6 py-5 border-b border-[#EDF1F5]">
              <h3 className="font-semibold text-[#0A1628]">Recent attendance</h3>
              <p className="text-sm text-[#5C6F85] mt-0.5">Your last 10 attendance records.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[#6B7E93] border-b border-[#EDF1F5]">
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-6 py-3 font-medium">Sign in</th>
                    <th className="px-6 py-3 font-medium">Sign out</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F5]">
                  {loading ? (
                    <tr><td colSpan={4} className="px-6 py-8 text-center text-[#7B8CA3]">Loading...</td></tr>
                  ) : history.length === 0 ? (
                    <tr><td colSpan={4} className="px-6 py-8 text-center text-[#7B8CA3]">No attendance records yet.</td></tr>
                  ) : (
                    history.map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAFBFC]">
                        <td className="px-6 py-3.5 text-[#1A2433] whitespace-nowrap">{formatDate(r.date)}</td>
                        <td className="px-6 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatTime(r.sign_in_time)}</td>
                        <td className="px-6 py-3.5 text-[#5C6F85] whitespace-nowrap">{formatTime(r.sign_out_time)}</td>
                        <td className="px-6 py-3.5">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                            r.is_late ? "bg-orange-50 text-orange-700" : r.sign_in_time ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                          }`}>
                            {r.is_late ? "Late" : r.sign_out_time ? "Completed" : r.sign_in_time ? "On time" : "—"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: info panel */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
            <h3 className="font-semibold text-[#0A1628] mb-4">How it works</h3>
            <ol className="space-y-4">
              {[
                { icon: MapPin, title: "Location check", desc: "Turn on your phone location. You must be inside the configured school radius; missing coordinates block attendance." },
                { icon: ScanFace, title: "Face verification", desc: "Take a quick photo. It must match the face photo in your profile." },
                { icon: Clock, title: "Time recorded", desc: `Sign in before ${settings?.late_time || "08:00"} to be marked on time.` },
                { icon: ShieldCheck, title: "Saved securely", desc: "Your record is saved to the school portal and visible to the admin." },
              ].map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-pale text-emerald flex items-center justify-center flex-shrink-0">
                    <s.icon size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#1A2433]"><span className="text-emerald mr-1">{i + 1}.</span>{s.title}</p>
                    <p className="text-xs text-[#5C6F85] mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl bg-[#F7FAF8] border border-emerald/10 p-6">
            <div className="flex items-start gap-3">
              <Info size={18} className="text-emerald flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-[#0A1628]">School location status</p>
                <p className="text-xs text-[#5C6F85] mt-1 leading-relaxed">
                  {settings?.school_lat !== null && settings?.school_lat !== undefined && settings?.school_lng !== null && settings?.school_lng !== undefined
                    ? `Mandatory geofence active. Allowed radius: ${settings.school_radius_meters}m from the school location.`
                    : "School location is not configured. Attendance is blocked until an administrator sets verified coordinates in Admin Settings."}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E8EDF3] shadow-soft p-6">
            <h3 className="font-semibold text-[#0A1628] mb-2">Your attendance face photo</h3>
            <p className="text-xs text-[#5C6F85] mb-4">This is the photo used to verify your identity during sign-in.</p>
            {teacher?.face_photo_url ? (
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teacher.face_photo_url} alt="Attendance face" className="w-20 h-20 rounded-xl object-cover border border-[#E3E8EF]" />
                <div>
                  <p className="text-sm font-medium text-emerald flex items-center gap-1.5"><CheckCircle2 size={15} /> Face photo enrolled</p>
                  <Link href="/teacher/profile" className="text-xs text-[#5C6F85] hover:text-emerald underline underline-offset-2 mt-1 inline-block">Update photo</Link>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-[#F3F6F9] border border-dashed border-[#D0D9E4] flex items-center justify-center text-[#9AA9BA]">
                  <ScanFace size={28} />
                </div>
                <div>
                  <p className="text-sm font-medium text-amber-700 flex items-center gap-1.5"><AlertTriangle size={15} /> No face photo yet</p>
                  <Link href="/teacher/profile" className="text-xs text-emerald font-medium hover:underline mt-1 inline-block">Upload now →</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
