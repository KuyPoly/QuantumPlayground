// QFT: the tune as a sound wave over time (the input signal). Drawing only, no simulation.

import { waveform } from "../tunes";

interface Props {
  notes: number[];
  size: number;
}

const W = 600;
const H = 90;

export default function Waveform({ notes, size }: Props) {
  const wave = waveform(notes, size);
  const peak = Math.max(...wave.map(Math.abs)) || 1;
  const points = wave.map((v, t) => `${((t / (size - 1)) * W).toFixed(1)},${(H / 2 - (v / peak) * (H / 2 - 6)).toFixed(1)}`).join(" ");

  return (
    <figure className="m-0 flex flex-col gap-1">
      <figcaption className="flex justify-between text-xs text-glass-t">
        <span className="font-display text-[13px] font-semibold text-gold-l">Waveform · the tune over time</span>
        <span>{size} samples</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[90px] w-full rounded-lg bg-glass-2" role="img" aria-label="Waveform of the tune">
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} className="stroke-glass-line" strokeWidth="1" />
        <polyline points={points} fill="none" className="stroke-gold" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
    </figure>
  );
}
