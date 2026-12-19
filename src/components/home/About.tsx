import Reveal from "./Reveal";
import { PILLARS, SITE } from "@/lib/site";

export default function About() {
  return <section className="section" id="about" aria-labelledby="about-title">
    <Reveal><h2 id="about-title" className="h2">A community built around learning</h2>
      <p className="lead narrow">{SITE.name} serves its school community in {SITE.place}. Explore our values and the resources available through the school portal.</p></Reveal>
    <div className="pillars">{PILLARS.map((p, i) => <Reveal key={p.title} delay={i * 90}><article className="glass pillar"><h3>{p.title}</h3><p>{p.body}</p></article></Reveal>)}</div>
  </section>;
}
