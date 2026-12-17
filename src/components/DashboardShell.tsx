"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { cn, getInitials } from "@/lib/utils";
import {
  ShieldCheck,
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
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";
import { AnimatePresence, m } from "framer-motion";

export interface NavItem {
  href: string;
  label: string;
  icon: "overview" | "attendance" | "profile" | "notifications" | "teachers" | "settings" | "timetable" | "invite" | "security";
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
  security: ShieldCheck,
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
  const [collapsed, setCollapsed] = useState(false);

  const roleLabel = role === "admin" ? "Administrator" : "Teacher";

  const Nav = ({ onNavigate, isCollapsed = false }: { onNavigate?: () => void; isCollapsed?: boolean }) => (
    <nav className="flex flex-col gap-1">
      {navItems.map((item) => {
        const Icon = iconMap[item.icon];
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={isCollapsed ? item.label : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3.5 py-3 text-[14px] font-medium transition-all duration-300",
              active ? "side-link side-link-active" : "side-link",
              isCollapsed && "justify-center !px-2"
            )}
          >
            <Icon
              size={19}
              className={cn("side-icon", active ? "text-[#28200b]" : "")}
            />
            {!isCollapsed && <span className="flex-1 min-w-0 truncate">{item.label}</span>}
            {item.badge ? (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-semibold flex items-center justify-center">
                {item.badge}
              </span>
            ) : active && !isCollapsed ? (
              <ChevronRight size={16} className="text-white/40" />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  const SidebarContent = ({ onNavigate, isCollapsed = false }: { onNavigate?: () => void; isCollapsed?: boolean }) => (
    <div className="flex flex-col h-full">
      <div className={cn("px-5 pt-6 pb-5 border-b border-white/10", isCollapsed && "px-3")}>
        <div className={cn("flex items-center", isCollapsed ? "justify-center" : "justify-between gap-2")}>
          <Link href="/" className="flex items-center gap-3 min-w-0" onClick={onNavigate} aria-label="St Pancratius home">
            <LogoMark className="w-10 h-10 flex-shrink-0" />
            {!isCollapsed && <div className="leading-none min-w-0"><div className="font-semibold text-white text-[14px] tracking-wide truncate">ST PANCRATIUS</div><div className="text-[10px] tracking-[0.18em] uppercase text-white/45 mt-1">Attendance Portal</div></div>}
          </Link>
          {!onNavigate && <button type="button" className="sidebar-collapse-button" onClick={() => setCollapsed(v => !v)} aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}>{isCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>}
        </div>
      </div>

      <div className={cn("px-4 py-5 flex-1 overflow-y-auto", isCollapsed && "px-2")}>
        {!isCollapsed && <p className="px-3 mb-3 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#edcf7d]/70">{roleLabel} menu</p>}
        <Nav onNavigate={onNavigate} isCollapsed={isCollapsed} />
      </div>

      <div className={cn("p-4 border-t border-white/10", isCollapsed && "px-2")}>
        <Link href={role === "admin" ? "/admin/profile" : "/teacher/profile"} onClick={onNavigate} title="My Profile" className={cn("flex items-center gap-3 px-2 mb-3 rounded-xl hover:bg-white/[.06] transition-all duration-300", isCollapsed && "justify-center px-0 py-1")}>
          <div className="w-10 h-10 rounded-full bg-white/5 text-[#edcf7d] flex items-center justify-center text-sm font-semibold overflow-hidden flex-shrink-0 avatar-ring">
            {avatarUrl ? <img src={avatarUrl} alt={name || "Profile"} className="w-full h-full object-cover" /> : getInitials(name)}
          </div>
          {!isCollapsed && <div className="min-w-0 flex-1 py-2"><p className="text-sm font-medium text-white truncate">{name || "User"}</p><p className="text-[11px] text-[#edcf7d]/75">{roleLabel}</p><p className="text-xs text-white/45 truncate">{email}</p></div>}
        </Link>
        <button onClick={onSignOut} aria-label="Sign out" className={cn("w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-white/60 hover:bg-red-500/10 hover:text-red-300 transition-all duration-300", isCollapsed && "justify-center px-2")}>
          <LogOut size={18} />{!isCollapsed && "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="lux-app min-h-screen">
      <div aria-hidden="true" className="ambient-layer"><div className="ambient-mesh"/><div className="smoke smoke-top"/><div className="smoke smoke-bottom"/></div>
      {/* Desktop sidebar */}
      <aside className={cn("hidden md:fixed md:inset-y-0 md:left-0 md:flex md:flex-col sidebar-glass z-30 transition-[width] duration-300", collapsed ? "md:w-[72px] lg:w-[80px] min-[1440px]:w-[88px]" : "md:w-[240px] lg:w-[260px] min-[1440px]:w-[280px]")}>
        <SidebarContent isCollapsed={collapsed} />
      </aside>

      {/* Mobile header */}
      <div className="md:hidden sticky top-0 z-40 mobile-topbar">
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
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="dashboard-mobile-navigation"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <m.div id="dashboard-mobile-navigation" key="mobile-nav" className="md:hidden fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .22 }}>
            <button type="button" className="mobile-nav-backdrop absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label="Close navigation menu" />
            <m.aside className="mobile-drawer" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 360, damping: 34 }}>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </m.aside>
          </m.div>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className={cn("relative z-[1] transition-[padding] duration-300", collapsed ? "md:pl-[72px] lg:pl-[80px] min-[1440px]:pl-[88px]" : "md:pl-[240px] lg:pl-[260px] min-[1440px]:pl-[280px]")}>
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
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-[240px] lg:w-[260px] min-[1440px]:w-[280px] flex-col sidebar-glass p-5">
        <div className="flex items-center gap-3 border-b border-white/10 pb-5"><LogoMark className="w-10 h-10"/><div className="flex-1"><div className="skeleton h-3 w-28"/><div className="skeleton h-2 w-20 mt-2"/></div></div>
        <div className="mt-7 space-y-3">{Array.from({length:count},(_,i)=><div key={i} className="skeleton h-11 rounded-2xl"/>)}</div>
        <div className="mt-auto skeleton h-14 rounded-2xl"/>
      </aside>
      <div className="relative z-[1] md:pl-[240px] lg:pl-[260px] min-[1440px]:pl-[280px]"><header className="md:hidden mobile-topbar h-[66px]"/><main className="p-5 sm:p-8 max-w-7xl mx-auto"><div className="skeleton h-36 rounded-[26px] mb-6"/><div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">{Array.from({length:4},(_,i)=><div key={i} className="skeleton h-28 rounded-2xl"/>)}</div><div className="grid xl:grid-cols-3 gap-5"><div className="skeleton h-72 rounded-2xl xl:col-span-2"/><div className="skeleton h-72 rounded-2xl"/></div></main></div>
    </div>
  );
}
