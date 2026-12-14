"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/lib/useAuth";
import { AuthContext } from "@/lib/auth-context";
import { Loader2 } from "lucide-react";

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
    if (role !== "admin" && role !== "super_admin") {
      router.replace("/auth/admin/login");
    }
  }, [auth.loading, auth.userId, auth.profile, router]);

  if (auth.loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gold/10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-[#C99A3F] animate-spin" />
          </div>
          <p className="text-sm text-[#5C6F85]">Loading admin portal...</p>
        </div>
      </div>
    );
  }

  if (!auth.userId || (auth.profile?.role !== "admin" && auth.profile?.role !== "super_admin")) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-6 h-6 text-[#C99A3F] animate-spin" />
          <p className="text-sm text-[#5C6F85]">Redirecting...</p>
        </div>
      </div>
    );
  }

  const name = auth.admin?.full_name || auth.profile?.full_name || "Administrator";
  const avatar = auth.admin?.avatar_url || auth.profile?.avatar_url || null;

  return (
    <AuthContext.Provider value={auth}>
      <DashboardShell
        role="admin"
        name={name}
        email={auth.email}
        avatarUrl={avatar}
        onSignOut={auth.signOut}
        navItems={[
          { href: "/admin", label: "Overview", icon: "overview" },
          { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
          { href: "/admin/teachers", label: "Teachers", icon: "teachers" },
          { href: "/admin/settings", label: "Settings", icon: "settings" },
        ]}
      >
        {children}
      </DashboardShell>
    </AuthContext.Provider>
  );
}
