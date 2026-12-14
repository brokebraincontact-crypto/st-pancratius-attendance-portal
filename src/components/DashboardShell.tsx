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
} from "lucide-react";
import { useState } from "react";

export interface NavItem {
  href: string;
  label: string;
  icon: "overview" | "attendance" | "profile" | "notifications" | "teachers" | "settings";
  badge?: number;
}

const iconMap = {
  overview: LayoutDashboard,
  attendance: Clock,
  profile: User,
  notifications: Bell,
  teachers: Users,
  settings: Settings,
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
              active
                ? "bg-[#0A1628] text-white shadow-sm"
                : "text-[#5C6F85] hover:bg-[#F3F6F9] hover:text-[#1A2433]"
            )}
          >
            <Icon
              size={19}
              className={cn("flex-shrink-0", active ? "text-[#3DD6A3]" : "text-[#7B8CA3] group-hover:text-[#1A2433]")}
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
      <div className="px-5 pt-6 pb-6 border-b border-[#EAEFF5]">
        <Link href="/" className="flex items-center gap-3" onClick={onNavigate}>
          <LogoMark className="w-10 h-10" />
          <div className="leading-none min-w-0">
            <div className="font-semibold text-[#0A1628] text-[14px] tracking-wide truncate">ST PANCRATIUS</div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B8CA3] mt-1">Attendance Portal</div>
          </div>
        </Link>
      </div>

      <div className="px-4 py-5 flex-1 overflow-y-auto">
        <p className="px-3 mb-3 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A9AB0]">
          {roleLabel} menu
        </p>
        <Nav onNavigate={onNavigate} />
      </div>

      <div className="p-4 border-t border-[#EAEFF5]">
        <div className="flex items-center gap-3 px-2 mb-3">
          <div className="w-10 h-10 rounded-full bg-[#0A1628] text-white flex items-center justify-center text-sm font-semibold overflow-hidden flex-shrink-0">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={name || "Avatar"} className="w-full h-full object-cover" />
            ) : (
              getInitials(name)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#1A2433] truncate">{name || "User"}</p>
            <p className="text-xs text-[#7B8CA3] truncate">{email}</p>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#5C6F85] hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[280px] lg:flex-col bg-white border-r border-[#E8EDF3] z-30">
        <SidebarContent />
      </aside>

      {/* Mobile header */}
      <div className="lg:hidden sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-[#E8EDF3]">
        <div className="flex items-center justify-between px-4 h-16">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoMark className="w-9 h-9" />
            <div className="leading-none">
              <div className="font-semibold text-[#0A1628] text-[13px] tracking-wide">ST PANCRATIUS</div>
              <div className="text-[9px] tracking-[0.16em] uppercase text-[#7B8CA3] mt-0.5">Attendance</div>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="w-10 h-10 rounded-xl border border-[#E3E8EF] flex items-center justify-center text-[#1A2433] bg-white"
            aria-label="Open menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-[#0A1628]/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute top-0 left-0 bottom-0 w-[300px] max-w-[85vw] bg-white shadow-2xl">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main */}
      <div className="lg:pl-[280px]">
        <main className="min-h-screen">
          {children}
        </main>
      </div>
    </div>
  );
}
