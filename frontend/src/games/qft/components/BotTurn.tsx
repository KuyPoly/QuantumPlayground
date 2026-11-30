// QFT, You vs Bot vs Quantum: the bot's turn. It scans every frequency bin with its DFT/FFT while a counter
// climbs to its step count, then shows the note it found. Steps and answer come from the backend's classical
// result; this only animates them.

import { useEffect, useRef, useState } from "react";

interface Props {
  algorithm: "dft" | "fft";
  /** Bot's total steps (response.classical.steps). */
  steps: number;
  /** The note the bot found (response.classical.answer). */
  answer: string;
  /** Number of frequency bins N. */
  size: number;
  /** Called once the scan has finished and its result was shown. */
  onDone: () => void;
}

const SCAN_MS = 2600;
const SHOW_MS = 1200;

export default function BotTurn({ algorithm, steps, answer, size, onDone }: Props) {
  const [progress, setProgress] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  // Scan from 0 to 100%, hold the answer on screen for a moment, then hand over to quantum.
  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const scan = reduced ? 0 : SCAN_MS;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = scan === 0 ? 1 : Math.min(1, (now - start) / scan);
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const timer = window.setTimeout(() => done.current(), scan + SHOW_MS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  const finished = progress >= 1;
  const bin = Math.min(size - 1, Math.floor(progress * size));

  return (
    <div className="flex flex-none flex-col gap-2 rounded-lg border-2 border-rule bg-paper p-3" aria-live="polite">
      <div className="flex items-baseline justify-between gap-2">
        <b className="font-display text-[15px]">Bot's turn · {algorithm.toUpperCase()}</b>
        <span className="font-mono text-sm font-bold tabular-nums">
          {Math.round(progress * steps).toLocaleString()} / {steps.toLocaleString()} steps
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-chip" role="progressbar" aria-label="Bins scanned" aria-valuemin={0} aria-valuemax={size} aria-valuenow={finished ? size : bin}>
        <span className="block h-full rounded-full bg-sea" style={{ width: `${progress * 100}%` }} />
      </div>
      <span className={`text-sm ${finished ? "font-bold text-ok motion-safe:animate-pop" : "text-ink-soft"}`}>
        {finished ? `Bot found note ${answer}. Now quantum plays.` : `Computing frequency bin ${bin} of ${size} …`}
      </span>
    </div>
  );
}
