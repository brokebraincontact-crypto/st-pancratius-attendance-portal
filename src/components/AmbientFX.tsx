// A single decorative layer shared by the homepage and authentication screens.
export function AmbientFX() {
  return (
    <div className="fx-root" aria-hidden="true">
      <div className="fx-grad" />
      <div className="fx-beam fx-beam-1" />
      <div className="fx-beam fx-beam-2" />
      <div className="fx-streak" />
      <div className="fx-streak-vertical" />
      <div className="fx-grid" />
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} className={`fx-b fx-b-${i % 4}`} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </div>
  );
}
