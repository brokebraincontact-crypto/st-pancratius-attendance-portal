import Link from "next/link";
import { NAV, SITE } from "@/lib/site";

export default function Footer() {
  return <footer className="footer" id="contact"><div className="foot-grid">
    <div><h2 className="foot-title">{SITE.name}</h2><p>{SITE.place}</p><p><a href={SITE.mapUrl} target="_blank" rel="noopener noreferrer">Find the school on Maps</a></p></div>
    <div><h2 className="foot-title">Contact</h2>
      {SITE.phone && SITE.phoneHref && <p><a href={SITE.phoneHref}>{SITE.phone}</a></p>}
      {SITE.email && <p><a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>}
      {SITE.whatsapp && <p><a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></p>}
      {!SITE.phone && !SITE.email && !SITE.whatsapp && <p>Verified school contact details are pending.</p>}
    </div>
    <div><h2 className="foot-title">Quick links</h2><ul>{NAV.map((n) => <li key={n.href}><a href={n.href}>{n.label}</a></li>)}<li><Link href="/auth/teacher/login">Staff sign in</Link></li><li><Link href="/auth/admin/login">Admin sign in</Link></li></ul></div>
  </div><p className="copy">© {new Date().getFullYear()} {SITE.name}</p></footer>;
}
