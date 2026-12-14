"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { cn, getInitials } from "@/lib/utils";
import {
  LayoutDashboard,
  Clock,
  User,
  Bell,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  CalendarDays,
  UserPlus,
} from "lucide-react";
import { useState } from "react";

export interface NavItem {
  href: string;
  label: string;
  icon: "overview" | "attendance" | "profile" | "notifications" | "teachers" | "settings" | "timetable" | "invite";
  badge?: number;
}

const iconMap = {
  overview: LayoutDashboard,
  attendance: Clock,
  profile: User,
  notifications: Bell,
  teachers: Users,
  settings: Settings,
  timetable: CalendarDays,
  invite: UserPlus,
};

export function DashboardShell({
  role,
  name,
  email,
  avatarUrl,
  navItems,
  onSignOut,
  children,
}: {
  role: "teacher" | "admin";
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  navItems: NavItem[];
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const roleLabel = role === "admin" ? "Administrator" : "Teacher";

  const Nav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex flex-col gap-1">
      {navItems.map((item) => {
        const Icon = iconMap[item.icon];
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3.5 py-3 text-[14px] font-medium transition-all duration-200",
              active ? "side-link side-link-active" : "side-link"
            )}
          >
            <Icon
              size={19}
              className={cn("side-icon", active ? "text-[#28200b]" : "")}
            />
            <span className="flex-1">{item.label}</span>
            {item.badge ? (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-semibold flex items-center justify-center">
                {item.badge}
              </span>
            ) : active ? (
              <ChevronRight size={16} className="text-white/40" />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  const SidebarContent = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-6 pb-6 border-b border-white/10">
        <Link href="/" className="flex items-center gap-3" onClick={onNavigate}>
          <LogoMark className="w-10 h-10" />
          <div className="leading-none min-w-0">
            <div className="font-semibold text-white text-[14px] tracking-wide truncate">ST PANCRATIUS</div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-white/45 mt-1">Attendance Portal</div>
          </div>
        </Link>
      </div>

      <div className="px-4 py-5 flex-1 overflow-y-auto">
        <p className="px-3 mb-3 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#edcf7d]/70">
          {roleLabel} menu
        </p>
        <Nav onNavigate={onNavigate} />
      </div>

      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3 px-2 mb-3">
          <div className="w-10 h-10 rounded-full bg-white/5 text-[#edcf7d] flex items-center justify-center text-sm font-semibold overflow-hidden flex-shrink-0 avatar-ring">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={name || "Avatar"} className="w-full h-full object-cover" />
            ) : (
              getInitials(name)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">{name || "User"}</p>
            <p className="text-xs text-white/45 truncate">{email}</p>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-white/60 hover:bg-red-500/10 hover:text-red-300 transition-colors"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="lux-app min-h-screen">
      <div aria-hidden="true" className="ambient-layer"><div className="ambient-mesh"/><div className="smoke smoke-top"/><div className="smoke smoke-bottom"/></div>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[280px] lg:flex-col sidebar-glass z-30">
        <SidebarContent />
      </aside>

      {/* Mobile header */}
      <div className="lg:hidden sticky top-0 z-40 mobile-topbar">
        <div className="flex items-center justify-between px-4 h-16">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoMark className="w-9 h-9" />
            <div className="leading-none">
              <div className="font-semibold text-white text-[13px] tracking-wide">ST PANCRATIUS</div>
              <div className="text-[9px] tracking-[0.16em] uppercase text-white/45 mt-0.5">Attendance</div>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="icon-button"
            aria-label="Open menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="mobile-drawer">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main */}
      <div className="relative z-[1] lg:pl-[280px]">
        <main className="min-h-screen">
          {children}
        </main>
      </div>
    </div>
  );
}

export function DashboardSkeleton({ role }: { role: "teacher" | "admin" }) {
  const count = role === "admin" ? 6 : 3;
  return (
    <div className="lux-app min-h-screen">
      <div aria-hidden="true" className="ambient-layer"><div className="ambient-mesh"/><div className="smoke smoke-top"/><div className="smoke smoke-bottom"/></div>
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[278px] flex-col sidebar-glass p-5">
        <div className="flex items-center gap-3 border-b border-white/10 pb-5"><LogoMark className="w-10 h-10"/><div className="flex-1"><div className="skeleton h-3 w-28"/><div className="skeleton h-2 w-20 mt-2"/></div></div>
        <div className="mt-7 space-y-3">{Array.from({length:count},(_,i)=><div key={i} className="skeleton h-11 rounded-2xl"/>)}</div>
        <div className="mt-auto skeleton h-14 rounded-2xl"/>
      </aside>
      <div className="relative z-[1] lg:pl-[278px]"><header className="lg:hidden mobile-topbar h-[66px]"/><main className="p-5 sm:p-8 max-w-7xl mx-auto"><div className="skeleton h-36 rounded-[26px] mb-6"/><div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">{Array.from({length:4},(_,i)=><div key={i} className="skeleton h-28 rounded-2xl"/>)}</div><div className="grid lg:grid-cols-3 gap-5"><div className="skeleton h-72 rounded-2xl lg:col-span-2"/><div className="skeleton h-72 rounded-2xl"/></div></main></div>
    </div>
  );
}
