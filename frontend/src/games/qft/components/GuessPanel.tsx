// QFT, You vs Quantum: the player's classical turn. Pick a tuning fork and Strike it to test one note against
// the sound (costs N operations); the key's bar shows how strongly it matched. Tap the keys you think are in
// the sound, then Submit. Goal: name every note. Kept compact so the board still fits a 1280×800 screen.

import { KEYS, BASE_HZ, noteName, noteNames } from "../tunes";

interface Props {
  /** Number of samples N: one strike costs N operations. */
  size: number;
  /** The tuning fork that's selected (a note 1 … 12). */
  fork: number;
  onFork: (note: number) => void;
  /** How strongly each struck note matched the sound (0 … 1). */
  strengths: Map<number, number>;
  /** Notes tested so far: forks struck + picked keys not struck yet (each costs N). */
  tests: number;
  picked: number[];
  /** False once submitted (or while waiting for the backend). */
  open: boolean;
  /** After submitting: the tune's real notes, to mark right and wrong keys. */
  reveal: number[] | null;
  onStrike: () => void;
  onToggle: (note: number) => void;
  onSubmit: () => void;
}

export default function GuessPanel({ size, fork, onFork, strengths, tests, picked, open, reveal, onStrike, onToggle, onSubmit }: Props) {
  return (
    <div className="flex flex-none flex-col gap-1.5 rounded-lg border-2 border-rule bg-paper px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {reveal ? (
          <span className="text-[13px]">
            The notes were <b>{noteNames(reveal)}</b> <span className="text-xs text-ink-soft">· green ring = a real note · {(tests * size).toLocaleString()} operations</span>
          </span>
        ) : (
          <>
            <label htmlFor="qft-fork" className="font-display text-[13px] font-semibold text-ink">
              Fork
            </label>
            <input id="qft-fork" type="range" min={KEYS[0]} max={KEYS.at(-1)} value={fork} disabled={!open} onChange={(e) => onFork(Number(e.target.value))} className="w-28 accent-[var(--color-wood-d)]" aria-label="Tuning fork" aria-valuetext={noteName(fork)} />
            <b className="w-10 font-display text-[15px]">{noteName(fork)}</b>
            {/* Fixed width, so the Strike button doesn't jump when the pitch gets a digit longer. */}
            <span className="w-14 text-xs text-ink-soft tabular-nums">{fork * BASE_HZ} Hz</span>
            <button className="btn pri h-8 px-3 text-sm" onClick={onStrike} disabled={!open}>
              Strike
            </button>
            <span className="text-xs text-ink-soft tabular-nums" title="Every fork you strike and every key you submit is checked against all N samples">
              {tests} test{tests === 1 ? "" : "s"} × {size} = <b className="text-ink">{(tests * size).toLocaleString()}</b> ops
            </span>
            <span className="flex-1" />
            <span className="text-xs text-ink-soft">Picked: {picked.length ? <b className="text-ink">{noteNames(picked)}</b> : "none"}</span>
            <button className="btn pri h-8 px-3 text-sm" onClick={onSubmit} disabled={!open}>
              Submit
            </button>
          </>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1 sm:grid-cols-12" role="group" aria-label="Notes: tap the ones in the sound">
        {KEYS.map((k) => {
          const on = picked.includes(k);
          const strength = strengths.get(k);
          const real = reveal?.includes(k);
          const ring = reveal ? (real ? "ring-3 ring-ok" : on ? "ring-3 ring-neg" : "") : "";
          return (
            <button
              key={k}
              className={`relative flex h-10 items-end justify-center overflow-hidden rounded-md border-2 px-0.5 pb-1 font-display text-[13px] font-semibold transition ${on ? "border-wood-d bg-gold text-ink" : "border-rule bg-plank text-ink"} ${ring} ${k === fork && open ? "outline-2 outline-offset-1 outline-sea" : ""}`}
              aria-pressed={on}
              disabled={!open}
              onClick={() => onToggle(k)}
              title={`${noteName(k)} · ${k * BASE_HZ} Hz${strength === undefined ? "" : ` · match ${Math.round(strength * 100)}%`}`}
            >
              {strength !== undefined && <i className="absolute inset-x-1 bottom-0 rounded-t-sm bg-sea/50 transition-[height] duration-500" style={{ height: `${Math.max(4, strength * 100)}%` }} />}
              <span className="relative">{noteName(k)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
