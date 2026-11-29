// QFT, You vs Quantum: the player checks notes one at a time, like a classical search.
// Each check counts as one step.

import { useState, type FormEvent } from "react";

interface Props {
  /** Highest possible note: N/2 − 1. */
  maxNote: number;
  /** The player's checks, in order, with whether each was a note of the tune. */
  guesses: { note: number; hit: boolean }[];
  /** False once a note is found or the player gave up. */
  open: boolean;
  onGuess: (note: number) => void;
  onGiveUp: () => void;
}

export default function GuessPanel({ maxNote, guesses, open, onGuess, onGiveUp }: Props) {
  const [text, setText] = useState("");
  const note = Number(text);
  const valid = text !== "" && Number.isInteger(note) && note >= 1 && note <= maxNote;
  const repeat = valid && guesses.some((g) => g.note === note);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || repeat || !open) return;
    onGuess(note);
    setText("");
  };

  return (
    <div className="flex flex-col gap-2">
      <form className="flex flex-wrap items-center gap-2" onSubmit={submit}>
        <label htmlFor="qft-guess" className="font-display text-[13px] font-semibold text-ink">
          Your guess
        </label>
        <input
          id="qft-guess"
          type="number"
          min={1}
          max={maxNote}
          inputMode="numeric"
          value={text}
          disabled={!open}
          onChange={(e) => setText(e.target.value)}
          placeholder={`1 – ${maxNote}`}
          className="h-9 w-28 rounded-lg border-2 border-wood-d bg-paper px-2 font-mono text-ink"
        />
        <button className="btn pri h-9 px-3 text-sm" type="submit" disabled={!open || !valid || repeat}>
          Check note
        </button>
        <button className="btn ghost h-9 px-3 text-sm" type="button" disabled={!open} onClick={onGiveUp}>
          Give up
        </button>
        <span className="text-xs text-ink-soft">{repeat ? "Already checked." : `${guesses.length} check${guesses.length === 1 ? "" : "s"}`}</span>
      </form>
      {guesses.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Your checks">
          {guesses.map((g) => (
            <li key={g.note} className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${g.hit ? "bg-ok-l text-ink ring-2 ring-ok ring-inset motion-safe:animate-pop" : "bg-neg/20 text-bad ring-2 ring-neg/50 ring-inset"}`}>
              {g.note} {g.hit ? "✓" : "✗"}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
