// Splits a string into words so each word can fade up in turn (CSS only).
// The visible text is unchanged; screen readers get the full original string.
export function WordReveal({ text, float = false, startAt = 0 }: { text: string; float?: boolean; startAt?: number }) {
  const words = String(text ?? "").split(/(\s+)/);
  let n = startAt;
  return (
    <span aria-label={text} className="wr">
      {words.map((w, i) =>
        /^\s+$/.test(w) || w === "" ? (
          <span key={i} aria-hidden="true">{w}</span>
        ) : (
          <span key={i} aria-hidden="true" className={`wr-word${float ? " wr-float" : ""}`} style={{ ["--i" as string]: n++ }}>{w}</span>
        )
      )}
    </span>
  );
}
