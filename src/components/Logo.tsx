import { cn } from "@/lib/utils";

export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("logo-mark w-10 h-10", className)}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="18" fill={light ? "rgba(255,255,255,0.1)" : "#0A1628"} />
      <circle cx="32" cy="32" r="22" stroke="#D4A853" strokeWidth="1.5" opacity="0.8" />
      <path
        d="M32 15L35.2 24.8H45.5L37.2 30.8L40.4 40.5L32 34.5L23.6 40.5L26.8 30.8L18.5 24.8H28.8L32 15Z"
        fill="url(#logo-g)"
      />
      <path d="M22 46H42" stroke="#D4A853" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      <defs>
        <linearGradient id="logo-g" x1="22" y1="18" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3DD6A3" />
          <stop offset="1" stopColor="#1E8F6A" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Logo({
  light = false,
  showTagline = true,
  className,
  name,
  tagline,
  logoUrl,
}: {
  light?: boolean;
  showTagline?: boolean;
  className?: string;
  name?: string;
  tagline?: string;
  logoUrl?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={name || "School logo"} className="w-11 h-11 rounded-xl object-cover flex-shrink-0 border border-white/10" />
      ) : (
        <LogoMark light={light} className="w-11 h-11 flex-shrink-0" />
      )}
      <div className="leading-none">
        <div className={cn("font-semibold tracking-[0.02em] text-[15px] uppercase", light ? "text-white" : "text-[#0A1628]")}>
          {name || "ST PANCRATIUS"}
        </div>
        <div className={cn("text-[10px] tracking-[0.22em] uppercase mt-1 font-medium", light ? "text-white/60" : "text-[#5C6F85]")}>
          {tagline || (showTagline ? "Secondary School · Ebe" : "Attendance Portal")}
        </div>
      </div>
    </div>
  );
}
