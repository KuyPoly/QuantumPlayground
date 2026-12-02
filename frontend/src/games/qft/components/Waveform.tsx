// QFT: the tune as a sound wave over time (the input signal), with a button to hear it.
// Drawing and sound only, no simulation.

import { useEffect, useState } from "react";
import { isSoundOn } from "../../../shared/ui/audio";
import { playTune, stopTune } from "../sound";
import { waveform } from "../tunes";

interface Props {
  notes: number[];
  size: number;
  /** You vs Quantum: the selected tuning fork, drawn as a dashed pure note over the wave. */
  fork?: number | null;
}

const W = 600;
const H = 80;

export default function Waveform({ notes, size, fork = null }: Props) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const wave = waveform(notes, size);
  const peak = Math.max(...wave.map(Math.abs)) || 1;
  const line = (values: number[], scale: number) => values.map((v, t) => `${((t / (size - 1)) * W).toFixed(1)},${(H / 2 - (v / scale) * (H / 2 - 6)).toFixed(1)}`).join(" ");
  const points = line(wave, peak);
  const forkPoints = fork === null ? null : line(waveform([fork], size), 1);
  const key = notes.join(",");

  // A new tune (or leaving the page) stops the old sound.
  useEffect(() => {
    return () => {
      stopTune();
      setPlaying(false);
    };
  }, [key]);

  const toggle = () => {
    if (playing) return stopTune();
    const started = playTune(notes, () => setPlaying(false));
    setPlaying(started);
    setMuted(!started && !isSoundOn());
  };

  return (
    <figure className="m-0 flex flex-none flex-col gap-1">
      <figcaption className="flex items-center justify-between gap-2 text-xs text-ink-soft">
        <span className="font-display text-[13px] font-semibold text-ink">Waveform · the tune over time</span>
        <span className="flex items-center gap-2">
          {muted && <span className="text-bad">Sound is off (top right)</span>}
          <span>{size} samples</span>
          <button className="btn h-7 px-2.5 text-xs" onClick={toggle} aria-pressed={playing} title="Hear the tune: each note k plays at k × 110 Hz (A2 = 110 Hz)">
            {playing ? "■ Stop" : "▶ Play tune"}
          </button>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={`h-[72px] w-full rounded-lg border-2 bg-paper transition-colors ${playing ? "border-gold-d" : "border-rule"}`} role="img" aria-label="Waveform of the tune">
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} className="stroke-rule" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {forkPoints && <polyline points={forkPoints} fill="none" className="stroke-sea" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />}
        <polyline points={points} fill="none" className="stroke-wood-d" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
    </figure>
  );
}
