// QFT: the chance of measuring each frequency bin, from the backend's probabilities.
// Note k shows up at bin k and at its mirror N − k. Grows to fill the board (like Treasure Hunt's chests).

import { pct } from "../../../shared/ui/format";
import { fold, noteName } from "../tunes";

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
const FRAME = "relative min-h-[110px] flex-1 rounded-lg border-2 border-rule bg-paper";
const NOTE = "absolute inset-0 m-0 grid place-items-center px-4 text-center text-[13px] font-semibold text-ink-soft";

export default function Spectrum({ size, probabilities, notes, measured, hidden }: Props) {
  const header = (
    <figcaption className="flex justify-between text-xs text-ink-soft">
      <span className="font-display text-[13px] font-semibold text-ink">Spectrum · chance of each frequency bin</span>
      {measured !== null && <span>measured bin {measured} → {noteName(fold(measured, size))}</span>}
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
  const left = (bin: number) => `${((bin + 0.5) / size) * 100}%`;
  const peaks = peakBins(probabilities);

  return (
    <figure className="m-0 flex min-h-0 flex-1 flex-col gap-1">
      {header}
      <div className={FRAME}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" role="img" aria-label={`Spectrum, highest bin ${top} at ${pct(probabilities[top])}`}>
          <line x1={W / 2} y1="0" x2={W / 2} y2={H} className="stroke-rule" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {axisTicks(size).map((bin) => (
            <line key={bin} x1={(bin + 0.5) * bar} x2={(bin + 0.5) * bar} y1={H - 6} y2={H} className="stroke-ink-soft" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          {probabilities.map((p, bin) => (
            // Full-height bar scaled from the bottom, so a CSS transition animates the change.
            <rect
              key={bin}
              x={bin * bar}
              y={TOP}
              width={Math.max(bar - 0.4, 0.6)}
              height={H - TOP}
              style={{ transform: `scaleY(${p / max})`, transformBox: "fill-box", transformOrigin: "bottom" }}
              className={`transition-transform duration-500 ease-out ${bin === measured ? "fill-neg" : isNote(bin) ? "fill-gold-d" : "fill-sea"}`}
            >
              <title>{`Bar ${bin}: ${pct(p)}${isNote(bin) ? ` (${noteName(fold(bin, size))})` : ""}`}</title>
            </rect>
          ))}
          {measured !== null && <line x1={(measured + 0.5) * bar} y1="0" x2={(measured + 0.5) * bar} y2={H} className="stroke-neg" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
        {/* The number of each tall bar, just above it. */}
        {peaks.map((bin) => (
          <span
            key={bin}
            className="pointer-events-none absolute -translate-x-1/2 rounded bg-paper/90 px-0.5 font-mono text-[11px] leading-none font-bold text-ink transition-[bottom] duration-500 ease-out"
            style={{ left: left(bin), bottom: `calc(${(probabilities[bin] / max) * ((H - TOP) / H) * 100}% + 2px)` }}
          >
            {bin}
          </span>
        ))}
      </div>
      {/* Bar numbers along the bottom, every N/16 bars. */}
      <div className="relative h-3.5 font-mono text-[10.5px] text-ink-soft" aria-hidden="true">
        {axisTicks(size).map((bin) => (
          <span key={bin} className="absolute -translate-x-1/2" style={{ left: left(bin) }}>
            {bin}
          </span>
        ))}
      </div>
    </figure>
  );
}

const TOP = 20; // room above the tallest bar for its number

/** Bar numbers to label along the axis: every N/16 bars, plus the last one (0, 8, 16 … 120, 127 at N = 128). */
export function axisTicks(size: number): number[] {
  const step = Math.max(1, size / 16);
  const ticks = Array.from({ length: Math.ceil(size / step) }, (_, i) => i * step);
  if (ticks.at(-1) !== size - 1) ticks.push(size - 1);
  return ticks.filter((bin, i) => i === 0 || bin - ticks[i - 1] >= step / 2 || bin === size - 1);
}

/** The bars worth numbering: tall ones (at least a quarter of the tallest and 2%), at most 6. */
export function peakBins(probabilities: number[]): number[] {
  const max = Math.max(...probabilities, 0);
  return probabilities
    .map((p, bin) => ({ p, bin }))
    .filter(({ p }) => p >= 0.02 && p >= max / 4)
    .sort((a, b) => b.p - a.p)
    .slice(0, 6)
    .map(({ bin }) => bin)
    .sort((a, b) => a - b);
}
