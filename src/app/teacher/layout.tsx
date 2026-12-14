"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell, DashboardSkeleton } from "@/components/DashboardShell";
import { useAuth } from "@/lib/useAuth";
import { AuthContext } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.userId) {
      router.replace("/auth/teacher/login");
      return;
    }
    const role = auth.profile?.role;
    if (role === "admin" || role === "secondary_admin" || role === "super_admin") {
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



  if (auth.loading) return <DashboardSkeleton role="teacher"/>;

  if (!auth.userId || auth.profile?.role !== "teacher") return <DashboardSkeleton role="teacher"/>;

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
          { href: "/teacher", label: "Dashboard", icon: "overview" },
          { href: "/teacher/timetable", label: "Timetable", icon: "timetable" },
          { href: "/teacher/profile", label: "Profile", icon: "profile" },
        ]}
      >
        {children}
      </DashboardShell>
    </AuthContext.Provider>
  );
}
