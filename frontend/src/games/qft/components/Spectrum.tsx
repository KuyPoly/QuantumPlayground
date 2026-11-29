// QFT: the chance of measuring each frequency bin, from the backend's probabilities.
// Note k shows up at bin k and at its mirror N − k.

import { pct } from "../../../shared/ui/format";
import { fold } from "../tunes";

interface Props {
  size: number;
  probabilities: number[];
  /** Highlighted notes; null while the tune is hidden. */
  notes: number[] | null;
  measured: number | null;
  /** A match before measuring: chances stay hidden, like on real hardware. */
  hidden: boolean;
}

const W = 600;
const H = 140;
const NOTE = "m-0 grid h-[140px] place-items-center rounded-lg bg-glass-2 px-4 text-center text-[13px] text-glass-t";

export default function Spectrum({ size, probabilities, notes, measured, hidden }: Props) {
  const header = (
    <figcaption className="flex justify-between text-xs text-glass-t">
      <span className="font-display text-[13px] font-semibold text-gold-l">Spectrum · chance of each frequency bin</span>
      {measured !== null && <span>measured bin {measured} → note {fold(measured, size)}</span>}
    </figcaption>
  );

  if (hidden || probabilities.length === 0) {
    return (
      <figure className="m-0 flex flex-col gap-1">
        {header}
        <p className={NOTE}>
          {hidden ? "Chances hidden, like on real hardware. Build the full QFT, then measure." : "The qubits hold the wave over time. Apply a QFT layer to start turning it into frequencies."}
        </p>
      </figure>
    );
  }

  const max = Math.max(...probabilities) || 1;
  const bar = W / size;
  const isNote = (bin: number) => notes !== null && notes.includes(fold(bin, size));
  const top = probabilities.reduce((best, p, i) => (p > probabilities[best] ? i : best), 0);

  return (
    <figure className="m-0 flex flex-col gap-1">
      {header}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[140px] w-full rounded-lg bg-glass-2" role="img" aria-label={`Spectrum, highest bin ${top} at ${pct(probabilities[top])}`}>
        {probabilities.map((p, bin) => {
          // Full-height bar scaled from the bottom, so a CSS transition animates the change.
          return (
            <rect
              key={bin}
              x={bin * bar}
              y={8}
              width={Math.max(bar - 0.4, 0.6)}
              height={H - 8}
              style={{ transform: `scaleY(${p / max})`, transformBox: "fill-box", transformOrigin: "bottom" }}
              className={`transition-transform duration-500 ease-out ${bin === measured ? "fill-neg" : isNote(bin) ? "fill-target" : "fill-pos"}`}
            />
          );
        })}
        <line x1={W / 2} y1="0" x2={W / 2} y2={H} className="stroke-glass-line" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {measured !== null && (
          <line x1={(measured + 0.5) * bar} y1="0" x2={(measured + 0.5) * bar} y2={H} className="stroke-neg" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="flex justify-between font-mono text-[11px] text-glass-t">
        <span>0</span>
        <span>N/2 = {size / 2} · mirror line</span>
        <span>{size - 1}</span>
      </div>
    </figure>
  );
}
