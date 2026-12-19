import Link from "next/link";
import { SITE } from "@/lib/site";

export default function StickyMobileBar() {
  return <div className="sticky" role="region" aria-label="Quick links">
    <a className="btn primary" href="#admissions">Admissions</a>
    {SITE.phoneHref ? <a className="btn ghost" href={SITE.phoneHref}>Call</a> : <Link className="btn ghost" href="/auth/teacher/login">Staff sign in</Link>}
    {SITE.whatsapp ? <a className="btn wa" href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a> : <a className="btn ghost" href="#news">Notices</a>}
  </div>;
}
