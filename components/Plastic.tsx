import type { ReactNode } from "react";

export type Tone = "green" | "rose" | "gold";

/** The fine looping lines printed on real cards and banknotes. "petals" and "wave" change the shape. */
function Engraving({ petals, wave }: { petals: number; wave: number }) {
  const lines = Array.from({ length: 15 }, (_, k) => {
    const pts: string[] = [];
    for (let i = 0; i <= 144; i++) {
      const t = (i / 144) * Math.PI * 2;
      const r = (52 + k * 5.5) * (1 + wave * Math.sin(petals * t + k * 0.33)) * (1 + 0.06 * Math.cos(petals * 2 * t));
      pts.push(`${(246 + r * Math.cos(t)).toFixed(1)} ${(92 + r * Math.sin(t)).toFixed(1)}`);
    }
    return <path key={k} d={`M${pts.join("L")}Z`} />;
  });
  return <svg className="engraving" viewBox="0 0 342 216" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{lines}</svg>;
}

const Chip = () => (
  <svg className="chip" viewBox="0 0 44 34" aria-hidden="true">
    <rect width="44" height="34" rx="5" />
    <path d="M0 11h15v12H0M44 11H29v12h15M15 0v34M29 0v34" />
  </svg>
);

/** A card-shaped surface, in real credit card proportions. These designs are ours, not any bank's. */
export function Plastic({ tone, petals, wave, top, number, children }: { tone: Tone; petals: number; wave: number; top: ReactNode; number: ReactNode; children: ReactNode }) {
  return (
    <div className={`plastic ${tone}`}>
      <div className="face">
        <Engraving petals={petals} wave={wave} />
        <p className="face-top">{top}</p>
        <Chip />
        <p className="face-number">{number}</p>
        <div className="face-foot">{children}</div>
      </div>
    </div>
  );
}
