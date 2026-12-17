"use client";
import { passwordStrength } from "@/lib/security";

export function PasswordMeter({ value }: { value: string }) {
  const { score, label } = passwordStrength(value);
  if (!value) return null;
  const colors = ["", "#DC2626", "#F59E0B", "#3B82F6", "#10B981"];
  return (
    <div className="pw-meter" role="status" aria-live="polite">
      <div className="pw-meter-bars">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} style={{ background: n <= score ? colors[score] : "rgba(255,255,255,.14)" }} />
        ))}
      </div>
      <span className="pw-meter-label" style={{ color: colors[score] }}>{label}</span>
    </div>
  );
}
