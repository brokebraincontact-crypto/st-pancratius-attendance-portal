import Link from "next/link";
import NeonRibbon from "./NeonRibbon";
import PhotoCard from "./PhotoCard";
import { SCHOOL_IMAGE } from "@/lib/images";
import { SITE } from "@/lib/site";

export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <NeonRibbon />
      <div className="hero-copy">
        <p className="kicker">Secondary School · {SITE.place}</p>
        <h1 id="hero-title" className="display">
          <span className="line" style={{ "--i": 0 } as React.CSSProperties}><span>Learning with purpose.</span></span>
          <span className="line" style={{ "--i": 1 } as React.CSSProperties}><span><em>Growing together.</em></span></span>
        </h1>
        <p className="lead">Welcome to {SITE.name}. Explore school life, find current notices and access the staff attendance portal.</p>
        <div className="home-hero-actions">
          <a className="btn primary" href="#admissions">Admissions information</a>
          <Link className="btn ghost" href="/auth/teacher/login">Staff sign in</Link>
          <Link className="btn ghost" href="/auth/admin/login">Admin sign in</Link>
        </div>
        <ul className="pills" aria-label="School values"><li>Faith</li><li>Discipline</li><li>Excellence</li></ul>
      </div>
      <div className="rows" aria-label="Illustrative artwork">
        <div className="row">
          {[0, 1, 2, 3].map((i) => <PhotoCard key={i} src={SCHOOL_IMAGE.src} alt={i === 0 ? SCHOOL_IMAGE.alt : ""} priority={i === 0} caption={i === 0 ? "Illustrative campus artwork" : undefined} />)}
        </div>
        <div className="row rev">
          {[0, 1, 2, 3].map((i) => <PhotoCard key={i} src={SCHOOL_IMAGE.src} alt={i === 0 ? SCHOOL_IMAGE.alt : ""} caption={i === 0 ? "Illustrative campus artwork" : undefined} />)}
        </div>
      </div>
    </section>
  );
}
