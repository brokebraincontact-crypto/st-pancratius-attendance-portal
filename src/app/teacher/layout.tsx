"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/lib/useAuth";
import { AuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { Loader2 } from "lucide-react";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.userId) {
      router.replace("/auth/teacher/login");
      return;
    }
    const role = auth.profile?.role;
    if (role === "admin" || role === "super_admin") {
      router.replace("/admin");
      return;
    }
    if (role !== "teacher") {
      router.replace("/auth/teacher/login");
      return;
    }
    if (auth.teacher?.is_disabled) {
      supabase.auth.signOut().finally(() => {
        window.location.href = "/auth/teacher/login?disabled=1";
      });
    }
  }, [auth.loading, auth.userId, auth.profile, auth.teacher, router]);

  useEffect(() => {
    async function loadUnread() {
      if (!auth.userId) return;
      const { count } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", auth.userId)
        .eq("is_read", false);
      setUnread(count || 0);
    }
    loadUnread();
    // refresh periodically
    const t = setInterval(loadUnread, 30000);
    return () => clearInterval(t);
  }, [auth.userId]);

  if (auth.loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald/10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-emerald animate-spin" />
          </div>
          <p className="text-sm text-[#5C6F85]">Loading your portal...</p>
        </div>
      </div>
    );
  }

  if (!auth.userId || auth.profile?.role !== "teacher") {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-6 h-6 text-emerald animate-spin" />
          <p className="text-sm text-[#5C6F85]">Redirecting...</p>
        </div>
      </div>
    );
  }

  const name = auth.teacher?.full_name || auth.profile?.full_name || "Teacher";
  const avatar = auth.teacher?.profile_photo_url || auth.teacher?.avatar_url || auth.profile?.avatar_url || null;

  return (
    <AuthContext.Provider value={auth}>
      <DashboardShell
        role="teacher"
        name={name}
        email={auth.email}
        avatarUrl={avatar}
        onSignOut={auth.signOut}
        navItems={[
          { href: "/teacher", label: "Overview", icon: "overview" },
          { href: "/teacher/attendance", label: "Mark Attendance", icon: "attendance" },
          { href: "/teacher/profile", label: "My Profile", icon: "profile" },
          { href: "/teacher/notifications", label: "Notifications", icon: "notifications", badge: unread },
        ]}
      >
        {children}
      </DashboardShell>
    </AuthContext.Provider>
  );
}
