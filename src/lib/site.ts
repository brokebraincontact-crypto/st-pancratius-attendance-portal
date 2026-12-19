// Public-facing school content. Contact details and dated announcements are intentionally
// blank until the school confirms the exact values; never publish guessed contact information.
export const SITE = {
  name: "St. Pancratius Secondary School",
  short: "St. Pancratius",
  place: "Ebe, Enugu State",
  phone: null as string | null,
  phoneHref: null as string | null,
  whatsapp: null as string | null,
  email: null as string | null,
  mapUrl: "https://www.google.com/maps/search/?api=1&query=St.+Pancratius+Secondary+School+Ebe",
};

export const NAV = [
  { href: "#about", label: "About" },
  { href: "#gallery", label: "School life" },
  { href: "#news", label: "Notices" },
  { href: "#admissions", label: "Admissions" },
];

export const PILLARS = [
  { title: "Faith", body: "A Catholic school community grounded in prayer and care for one another." },
  { title: "Discipline", body: "Respect, responsibility and steady effort are part of everyday learning." },
  { title: "Excellence", body: "A welcoming environment where students are encouraged to learn and grow." },
];

// Do not insert sample, speculative, or undated announcements here.
export const NEWS: Array<{ tag: string; title: string; body: string }> = [];

export const CONTACT_DETAILS_PENDING = true;
