"use client";
import { LazyMotion, domAnimation } from "framer-motion";

// Loads only the animation features we use (about half the size of the full library).
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}
