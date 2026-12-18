"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell, DashboardSkeleton } from "@/components/DashboardShell";
import { useAuth } from "@/lib/useAuth";
import { AuthContext } from "@/lib/auth-context";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.userId) {
      router.replace("/auth/admin/login");
      return;
    }
    const role = auth.profile?.role;
    if (role === "teacher") {
      router.replace("/teacher");
      return;
    }
    if (role !== "admin" && role !== "secondary_admin" && role !== "super_admin") {
      router.replace("/auth/admin/login");
    }
  }, [auth.loading, auth.userId, auth.profile, router]);

  if (auth.loading) return <DashboardSkeleton role="admin"/>;

  if (!auth.userId || (auth.profile?.role !== "admin" && auth.profile?.role !== "secondary_admin" && auth.profile?.role !== "super_admin")) return <DashboardSkeleton role="admin"/>;

  const name = auth.admin?.first_name?.trim() || auth.profile?.first_name?.trim() || auth.admin?.full_name?.split(" ")[0] || auth.profile?.full_name?.split(" ")[0] || auth.email?.split("@")[0] || "Admin";
  const avatar = auth.admin?.profile_picture_url || auth.admin?.avatar_url || auth.profile?.avatar_url || null;

  return (
    <AuthContext.Provider value={auth}>
      <DashboardShell
        role="admin"
        name={name}
        email={auth.email}
        avatarUrl={avatar}
        onSignOut={auth.signOut}
        navItems={[
          { href: "/admin", label: "Dashboard", icon: "overview" },
          { href: "/admin/profile", label: "My Profile", icon: "profile" },
          { href: "/admin/teachers", label: "Teachers", icon: "teachers" },
          { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
          { href: "/admin/timetable", label: "Timetable", icon: "timetable" },
          ...(auth.profile?.role === "super_admin" ? [{ href: "/admin/invite", label: "Invite Admin", icon: "invite" as const }] : []),
          ...(auth.profile?.role === "super_admin" ? [{ href: "/admin/security", label: "Security Logs", icon: "security" as const }] : []),
          { href: "/admin/settings", label: "Site Setting", icon: "settings" },
        ]}
      >
        {children}
      </DashboardShell>
    </AuthContext.Provider>
  );
}
