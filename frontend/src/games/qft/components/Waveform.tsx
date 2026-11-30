// QFT: the tune as a sound wave over time (the input signal). Drawing only, no simulation.

import { waveform } from "../tunes";

interface Props {
  notes: number[];
  size: number;
}

const W = 600;
const H = 80;

export default function Waveform({ notes, size }: Props) {
  const wave = waveform(notes, size);
  const peak = Math.max(...wave.map(Math.abs)) || 1;
  const points = wave.map((v, t) => `${((t / (size - 1)) * W).toFixed(1)},${(H / 2 - (v / peak) * (H / 2 - 6)).toFixed(1)}`).join(" ");

  return (
    <figure className="m-0 flex flex-none flex-col gap-1">
      <figcaption className="flex justify-between text-xs text-ink-soft">
        <span className="font-display text-[13px] font-semibold text-ink">Waveform · the tune over time</span>
        <span>{size} samples</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[72px] w-full rounded-lg border-2 border-rule bg-paper" role="img" aria-label="Waveform of the tune">
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} className="stroke-rule" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <polyline points={points} fill="none" className="stroke-wood-d" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
    </figure>
  );
}
