/**
 * Glowing neon ribbon behind the hero. Pure CSS (see globals.css).
 * - sweeps left-right and up-down
 * - colour cycles on a timer: green -> teal -> blue -> purple -> green, looping
 * Decorative only (aria-hidden). Stops moving when the visitor prefers reduced motion.
 */
export default function NeonRibbon() {
  return (
    <div className="ribbon" aria-hidden="true">
      <span className="arc arc-a" />
      <span className="arc arc-b" />
      <span className="arc arc-c" />
    </div>
  );
}
