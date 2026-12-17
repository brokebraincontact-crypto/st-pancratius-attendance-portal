// Decorative, CSS-only ambient layer (bubbles, smoke, light beams, sparks).
// Deterministic values -> identical on server and client (no hydration mismatch).
// Everything animates transform/opacity only, sits behind content, and ignores pointer events.
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

const BUBBLES = Array.from({ length: 22 }, (_, i) => ({
  g: "abcd"[i % 4],
  tone: i % 2 ? "gold" : "blue",
  style: {
    "--k": rnd(i, 1).toFixed(3),
    "--lane": `${(rnd(i, 2) * 90 + 3).toFixed(1)}%`,
    "--dur": `${(12 + rnd(i, 3) * 16).toFixed(1)}s`,
    "--delay": `-${(rnd(i, 4) * 12).toFixed(1)}s`,
    "--op": (0.12 + rnd(i, 5) * 0.23).toFixed(2),
    "--drift": `${((rnd(i, 6) - 0.5) * 8).toFixed(1)}vw`,
  } as Vars,
}));

const SPARKS = Array.from({ length: 25 }, (_, i) => ({
  kind: ["dot", "drop", "plus"][i % 3],
  tone: i % 2 ? "gold" : "blue",
  style: {
    left: `${(rnd(i, 11) * 96 + 2).toFixed(1)}%`,
    top: `${(rnd(i, 12) * 94 + 3).toFixed(1)}%`,
    "--k": rnd(i, 13).toFixed(3),
    "--dur": `${(6 + rnd(i, 14) * 10).toFixed(1)}s`,
    "--delay": `-${(rnd(i, 15) * 12).toFixed(1)}s`,
    "--jx": `${((rnd(i, 16) - 0.5) * 30).toFixed(0)}vw`,
    "--jy": `${((rnd(i, 17) - 0.5) * 30).toFixed(0)}vh`,
  } as Vars,
}));

export function AmbientFX() {
  return (
    <div className="fx-root" aria-hidden="true">
      <div className="fx-grad" />
      <div className="fx-orb fx-orb-1" />
      <div className="fx-orb fx-orb-2" />
      <div className="fx-orb fx-orb-3" />
      <div className="fx-orb fx-orb-4" />
      <div className="fx-beam fx-beam-1" />
      <div className="fx-beam fx-beam-2" />
      <div className="fx-beam fx-beam-3" />
      <div className="fx-smoke fx-smoke-1" />
      <div className="fx-smoke fx-smoke-2" />
      <div className="fx-bubbles">
        {BUBBLES.map((b, i) => (
          <i key={i} className={`fx-b fx-b-${b.g} fx-t-${b.tone}`} style={b.style} />
        ))}
      </div>
      <div className="fx-sparks">
        {SPARKS.map((s, i) => (
          <span key={i} className={`fx-sp fx-sp-${s.kind} fx-t-${s.tone}`} style={s.style}>
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}
