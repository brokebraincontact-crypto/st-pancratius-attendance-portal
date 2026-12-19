"use client";
import { useRef } from "react";
import PhotoCard from "./PhotoCard";
import { GALLERY } from "@/lib/images";

export default function Gallery() {
  const track = useRef<HTMLDivElement>(null);
  const by = (dir: 1 | -1) =>
    track.current?.scrollBy({
      left: dir * Math.round(track.current.clientWidth * 0.8),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

  return (
    <section className="section" id="gallery" aria-labelledby="gallery-title">
      <div className="gal-head">
        <h2 id="gallery-title" className="h2">Life at St. Pancratius</h2>
        <div className="gal-btns">
          <button type="button" className="btn ghost sm" onClick={() => by(-1)} aria-label="Scroll gallery left">Prev</button>
          <button type="button" className="btn ghost sm" onClick={() => by(1)} aria-label="Scroll gallery right">Next</button>
        </div>
      </div>
      <div className="hscroll" ref={track} tabIndex={0} role="region" aria-label="School photo gallery. Scroll sideways.">
        {GALLERY.map((g) => (
          <PhotoCard key={g.caption} src={g.src} alt={g.alt} caption={g.caption} className="gal" />
        ))}
      </div>
    </section>
  );
}
