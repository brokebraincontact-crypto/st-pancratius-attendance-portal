import Link from "next/link";
import { NAV, SITE } from "@/lib/site";

export default function SiteNav() {
  return (
    <header className="navwrap">
      <nav className="pillnav" aria-label="Main">
        <Link href="/" className="brand"><span className="crest" aria-hidden="true">SP</span><span className="brandname">{SITE.short}</span></Link>
        <ul className="navlinks">{NAV.map((n) => <li key={n.href}><a href={n.href}>{n.label}</a></li>)}</ul>
        <div className="navcta">
          <Link href="/auth/teacher/login" className="navlogin">Staff sign in</Link>
          <Link href="/auth/admin/login" className="navlogin">Admin sign in</Link>
          <a href="#admissions" className="btn primary sm">Admissions</a>
          <details className="menu"><summary aria-label="Open menu"><span /><span /><span /></summary><ul>{NAV.map((n) => <li key={n.href}><a href={n.href}>{n.label}</a></li>)}<li><Link href="/auth/teacher/login">Staff sign in</Link></li><li><Link href="/auth/admin/login">Admin sign in</Link></li></ul></details>
        </div>
      </nav>
    </header>
  );
}
