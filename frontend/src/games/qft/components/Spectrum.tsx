// QFT: the chance of measuring each frequency bin, from the backend's probabilities.
// Note k shows up at bin k and at its mirror N − k. Grows to fill the board (like Treasure Hunt's chests).

import { pct } from "../../../shared/ui/format";
import { fold } from "../tunes";

interface Props {
  size: number;
  probabilities: number[];
  /** Highlighted notes; null while the tune is hidden. */
  notes: number[] | null;
  measured: number | null;
  /** You vs Quantum while guessing: the spectrum would give the notes away. */
  hidden: boolean;
}

const W = 600;
const H = 200;
const FRAME = "relative min-h-[150px] flex-1 rounded-lg border-2 border-rule bg-paper";
const NOTE = "absolute inset-0 m-0 grid place-items-center px-4 text-center text-[13px] font-semibold text-ink-soft";

export default function Spectrum({ size, probabilities, notes, measured, hidden }: Props) {
  const header = (
    <figcaption className="flex justify-between text-xs text-ink-soft">
      <span className="font-display text-[13px] font-semibold text-ink">Spectrum · chance of each frequency bin</span>
      {measured !== null && <span>measured bin {measured} → note {fold(measured, size)}</span>}
    </figcaption>
  );

  if (hidden || probabilities.length === 0) {
    return (
      <figure className="m-0 flex min-h-0 flex-1 flex-col gap-1">
        {header}
        <div className={FRAME}>
          <p className={NOTE}>{hidden ? "Spectrum hidden while you guess: it would give the notes away." : "The qubits hold the wave over time. Apply a QFT layer to start turning it into frequencies."}</p>
        </div>
      </figure>
    );
  }

  const max = Math.max(...probabilities) || 1;
  const bar = W / size;
  const isNote = (bin: number) => notes !== null && notes.includes(fold(bin, size));
  const top = probabilities.reduce((best, p, i) => (p > probabilities[best] ? i : best), 0);

  return (
    <figure className="m-0 flex min-h-0 flex-1 flex-col gap-1">
      {header}
      <div className={FRAME}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" role="img" aria-label={`Spectrum, highest bin ${top} at ${pct(probabilities[top])}`}>
          <line x1={W / 2} y1="0" x2={W / 2} y2={H} className="stroke-rule" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {probabilities.map((p, bin) => (
            // Full-height bar scaled from the bottom, so a CSS transition animates the change.
            <rect
              key={bin}
              x={bin * bar}
              y={8}
              width={Math.max(bar - 0.4, 0.6)}
              height={H - 8}
              style={{ transform: `scaleY(${p / max})`, transformBox: "fill-box", transformOrigin: "bottom" }}
              className={`transition-transform duration-500 ease-out ${bin === measured ? "fill-neg" : isNote(bin) ? "fill-gold-d" : "fill-sea"}`}
            />
          ))}
          {measured !== null && <line x1={(measured + 0.5) * bar} y1="0" x2={(measured + 0.5) * bar} y2={H} className="stroke-neg" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
      </div>
      <div className="flex justify-between font-mono text-[11px] text-ink-soft">
        <span>0</span>
        <span>N/2 = {size / 2} · mirror line</span>
        <span>{size - 1}</span>
      </div>
    </figure>
  );
}
