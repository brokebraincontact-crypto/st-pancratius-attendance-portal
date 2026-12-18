"use client";

import { usePathname } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const admin = pathname.startsWith("/auth/admin/");
  const register = pathname.endsWith("/register");
  const title = admin
    ? register ? "Authorised access only." : "School oversight, in one place."
    : register ? "Create your account." : "Welcome back.";
  const description = admin
    ? register ? "Admin accounts are created by invitation from the school's primary administrator. You will need a valid invite code." : "Sign in to monitor attendance, review teacher records, and manage school settings."
    : register ? "Join the staff portal to mark attendance, manage your profile, and stay connected." : "Sign in to mark your attendance, manage your profile, and keep track of your records.";
  return <AuthShell side={admin ? "admin" : "teacher"} eyebrow={admin ? "Admin Portal" : "Teacher Portal"} title={title} description={description}><div key={pathname} className="auth-form-content">{children}</div></AuthShell>;
}
