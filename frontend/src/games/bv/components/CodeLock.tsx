// BV: the secret code as a row of bit tiles, written like Qiskit prints it (qubit 0 on the right).
// Learn mode: click a tile to flip it. Match: "?" until measured. After measuring, the read code
// sits under the secret so each bit shows whether it matched.

import type { CSSProperties } from "react";

interface Props {
  n: number;
  /** null while hidden (a match before measuring). */
  secret: string | null;
  measured: string | null;
  /** Learn mode before the first move. */
  onFlip?: (index: number) => void;
}

const TILE = "grid h-12 place-items-center rounded-xl border-3 font-mono text-xl font-bold transition duration-150 ease-out sm:h-16 sm:text-[28px]";
const LOOK = {
  "1": "border-gold-d bg-gold text-ink shadow-[0_4px_0_rgb(90_55_20/0.45)]",
  "0": "border-wood-d bg-plank text-ink-soft shadow-[0_4px_0_rgb(90_55_20/0.45)]",
  "?": "border-dashed border-wood-d/60 bg-paper/50 text-ink-soft",
};
const FLIP = "hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[3px] active:shadow-none";
const LAB = "font-display text-[13px] font-semibold text-ink-soft";

export default function CodeLock({ n, secret, measured, onFlip }: Props) {
  const bits = Array.from({ length: n }, (_, i) => i);
  const cols = { gridTemplateColumns: `52px repeat(${n}, minmax(0, 56px))` } as CSSProperties;

  return (
    <div className="flex flex-col gap-2 self-center">
      <div className="grid items-center gap-1.5 sm:gap-2" style={cols} role="group" aria-label="Secret code">
        <span className={LAB}>Secret</span>
        {bits.map((i) => {
          const bit = (secret?.[i] ?? "?") as keyof typeof LOOK;
          const label = `Qubit ${n - 1 - i}: ${secret ? bit : "hidden"}`;
          return onFlip ? (
            <button key={i} className={`${TILE} ${LOOK[bit]} ${FLIP}`} onClick={() => onFlip(i)} aria-label={`${label}, click to flip`}>
              {bit}
            </button>
          ) : (
            <span key={i} className={`${TILE} ${LOOK[bit]}`} aria-label={label}>
              {bit}
            </span>
          );
        })}
      </div>

      {measured && (
        <div className="grid items-center gap-1.5 sm:gap-2" style={cols} role="group" aria-label="Measured code">
          <span className={LAB}>Read</span>
          {bits.map((i) => {
            const hit = secret !== null && measured[i] === secret[i];
            return (
              <span
                key={i}
                className={`grid h-10 place-items-center rounded-lg border-2 font-mono text-lg font-bold motion-safe:animate-rise ${hit ? "border-ok bg-paper text-ok" : "border-bad bg-bad/10 text-bad"}`}
                aria-label={`Qubit ${n - 1 - i}: ${measured[i]}, ${hit ? "matches" : "wrong"}`}
              >
                {measured[i]}
              </span>
            );
          })}
        </div>
      )}

      <div className="grid gap-1.5 sm:gap-2" style={cols} aria-hidden="true">
        <span />
        {bits.map((i) => (
          <span key={i} className="text-center font-mono text-xs text-ink-soft">
            q{n - 1 - i}
          </span>
        ))}
      </div>
    </div>
  );
}
