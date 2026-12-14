export interface SiteContent {
  school_name_full: string;
  school_short_name: string;
  school_location_line: string;
  hero_badge: string;
  hero_title: string;
  hero_title_highlight: string;
  hero_description: string;
  primary_color: string;
  accent_color: string;
  hero_image_url: string;
  logo_url: string;
  show_effects: boolean;
  dark_mode: boolean;
  footer_text: string;
  portal_tagline: string;
  teacher_card_text: string;
  admin_card_text: string;
  announcement: string;
}

export const defaultSiteContent: SiteContent = {
  school_name_full: "ST PANCRATIUS SECONDARY SCHOOL EBE",
  school_short_name: "ST PANCRATIUS",
  school_location_line: "Secondary School · Ebe",
  hero_badge: "St Pancratius Secondary School, Ebe",
  hero_title: "Attendance,",
  hero_title_highlight: "verified with trust.",
  hero_description:
    "A secure staff portal for St Pancratius Secondary School. Sign in with confidence, mark attendance on campus, and keep every record clear, accurate, and accountable.",
  primary_color: "#1E8F6A",
  accent_color: "#D4A853",
  hero_image_url: "",
  logo_url: "",
  show_effects: true,
  dark_mode: true,
  footer_text: "© {year} St Pancratius Secondary School, Ebe. All rights reserved.",
  portal_tagline: "Staff Attendance Portal",
  teacher_card_text: "Mark your attendance, manage your profile, and view your sign-in history.",
  admin_card_text: "Oversee teacher attendance, review records, and manage school settings.",
  announcement: "",
};

export function mergeSiteContent(raw: unknown): SiteContent {
  if (!raw || typeof raw !== "object") return defaultSiteContent;
  const r = raw as Partial<SiteContent>;
  return { ...defaultSiteContent, ...r };
}
