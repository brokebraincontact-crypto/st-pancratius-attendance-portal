import Reveal from "./Reveal";
import { CONTACT_DETAILS_PENDING, SITE } from "@/lib/site";

export default function Admissions() {
  return <section className="section" id="admissions" aria-labelledby="adm-title">
    <Reveal><div className="glass band"><div>
      <p className="kicker">Admissions</p><h2 id="adm-title" className="h2">Start a conversation with the school</h2>
      <p className="lead">{CONTACT_DETAILS_PENDING ? "The school’s confirmed phone, WhatsApp and email details are not yet available for publication. Please check back for verified admissions contacts." : `Contact ${SITE.name} about admissions.`}</p>
    </div><div className="band-actions">
      {SITE.phoneHref && SITE.phone && <a className="btn primary" href={SITE.phoneHref}>Call {SITE.phone}</a>}
      {SITE.whatsapp && <a className="btn wa" href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer">Message on WhatsApp</a>}
      {SITE.email && <a className="btn ghost" href={`mailto:${SITE.email}`}>Email the school</a>}
      {!SITE.phone && !SITE.whatsapp && !SITE.email && <span className="btn ghost" aria-disabled="true">Verified contacts pending</span>}
    </div></div></Reveal>
  </section>;
}
