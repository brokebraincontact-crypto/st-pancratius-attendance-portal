// Shared input protection. Applied on the client AND mirrored by database policies / API routes.
const TAGS = /<\s*\/?\s*(script|iframe|object|embed|style|link|meta|svg|math)[^>]*>/gi;
const HANDLERS = /\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const JS_URL = /(javascript|vbscript|data)\s*:/gi;

export function cleanText(value: string, max = 200): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(TAGS, "")
    .replace(HANDLERS, "")
    .replace(JS_URL, "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, max);
}

export function cleanPhone(value: string): string {
  return String(value ?? "").replace(/[^\d+\s-]/g, "").slice(0, 20).trim();
}

export function isValidEmail(v: string): boolean {
  return /^[^\s@<>"']{1,64}@[^\s@<>"']{1,255}\.[^\s@<>"']{2,}$/.test(v.trim());
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters, with at least one letter and one number.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password must be at least 8 characters, with at least one letter and one number.";
  return null;
}

export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  if (!pw) return { score: 0, label: "" };
  const score = Math.min(4, Math.max(1, s)) as 1 | 2 | 3 | 4;
  return { score, label: ["", "Weak", "Fair", "Good", "Strong"][score] };
}

// Images: check the real file signature (not just the extension), max 2 MB, random name.
export async function checkImageFile(file: File): Promise<string | null> {
  if (file.size > 2 * 1024 * 1024) return "Image must be 2 MB or smaller.";
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const webp = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
  return jpg || png || webp ? null : "Only JPG, PNG or WebP images are allowed.";
}

export function randomFileId(ext = "webp"): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("") + "." + ext;
}

// Detects the real image type from the file's first bytes (never trusts file.type or the name).
export async function detectImage(file: File): Promise<{ mime: string; ext: string } | null> {
  const h = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46 && h[8] === 0x57 && h[9] === 0x45 && h[10] === 0x42 && h[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  return null;
}
