import Reveal from "./Reveal";
import { NEWS } from "@/lib/site";

export default function News() {
  return <section className="section" id="news" aria-labelledby="news-title">
    <Reveal><h2 id="news-title" className="h2">News and notices</h2></Reveal>
    {NEWS.length ? <div className="newsgrid">{NEWS.map((n, i) => <Reveal key={n.title} delay={i * 90}><article className="glass newscard"><p className="tags"><span>{n.tag}</span></p><h3>{n.title}</h3><p>{n.body}</p></article></Reveal>)}</div> : <p className="lead news-empty">No current notices have been provided for publication.</p>}
  </section>;
}
