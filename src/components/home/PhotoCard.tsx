"use client";
import { useRef } from "react";

/** Photo with a small 3D tilt on hover (max 7 degrees, no flip). Falls back to a plain gradient if the image fails. */
export default function PhotoCard({
  src,
  alt,
  priority = false,
  caption,
  className = "",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  caption?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(700px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) scale(1.03)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <div className={`pcard ${className}`}>
      <div ref={ref} className="pcard-in" onPointerMove={move} onPointerLeave={leave}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          onError={(e) => {
            e.currentTarget.style.visibility = "hidden";
          }}
        />
        {caption && <span className="pcap">{caption}</span>}
      </div>
    </div>
  );
}
