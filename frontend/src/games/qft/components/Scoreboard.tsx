// QFT match: the live race. Each competitor's steps so far; the bot's come from the backend.

import type { Classical } from "../store";

interface Row {
  label: string;
  steps: number | null;
  detail: string;
  /** null while still playing. */
  correct: boolean | null;
}

interface Props {
  user?: Row;
  bot?: Row & { algorithm: Classical; locked: boolean; onPick: (algorithm: Classical) => void };
  quantum: Row;
  /** Shown once the match is decided: the winner's label, or null when nobody was correct. */
  winner?: string | null;
}

const ALGORITHMS: { value: Classical; label: string; cost: string }[] = [
  { value: "fft", label: "FFT", cost: "N·log₂N" },
  { value: "dft", label: "DFT", cost: "N²" },
];

function Line({ label, steps, detail, correct }: Row) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 border-b border-rule py-1.5 last:border-b-0">
      <b className="font-display text-[15px]">
        {label}
        {correct !== null && <span className={`ml-1.5 text-xs ${correct ? "text-ok" : "text-neg"}`}>{correct ? "✓ correct" : "✗ wrong"}</span>}
      </b>
      <span className="font-mono text-[15px] font-bold tabular-nums">{steps === null ? "…" : steps.toLocaleString()}</span>
      <span className="col-span-2 text-xs text-ink-soft">{detail}</span>
    </li>
  );
}

export default function Scoreboard({ user, bot, quantum, winner }: Props) {
  return (
    <div className="card gap-1.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-base font-bold">The race</h3>
        <span className="text-xs text-ink-soft">fewest steps wins</span>
      </div>
      {bot && (
        <div className="flex items-center gap-1.5 text-xs" role="group" aria-label="Bot algorithm">
          <span className="text-ink-soft">Bot uses</span>
          {ALGORITHMS.map((a) => (
            <button key={a.value} className="btn h-7 px-2 text-xs" aria-pressed={bot.algorithm === a.value} disabled={bot.locked} onClick={() => bot.onPick(a.value)} title={`${a.label}: ${a.cost} steps`}>
              {a.label} · {a.cost}
            </button>
          ))}
        </div>
      )}
      <ul className="m-0 list-none p-0">
        {user && <Line {...user} />}
        {bot && <Line {...bot} />}
        <Line {...quantum} />
      </ul>
      {winner !== undefined && (
        <p className="m-0 rounded-lg bg-gold-l px-2.5 py-1 text-center font-display text-[15px] font-bold text-ink motion-safe:animate-pop">
          {winner === null ? "Nobody found a note" : `Winner: ${winner}`}
        </p>
      )}
    </div>
  );
}
