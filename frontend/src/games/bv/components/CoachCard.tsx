// BV: step-by-step hints from the Captain. Chances come from the backend response.

import type { ReactNode } from "react";
import { pct } from "../../../shared/ui/format";
import Parrot from "../../../shared/ui/Parrot";

export interface CoachState {
  mode: "learn" | "match";
  n: number;
  /** Ops matching the correct order so far, or null once off it. */
  progress: number | null;
  queries: number;
  /** Chance of reading the secret now; null in a match or before the backend answers. */
  chance: number | null;
  secret: string | null;
  measured: string | null;
}

interface Hint {
  kicker: string;
  title: string;
  body: ReactNode;
  next?: ReactNode;
}

export function hintFor(s: CoachState): Hint {
  const chance = s.chance === null ? "" : ` Chance of reading the secret: ${pct(s.chance)}.`;

  if (s.measured !== null) {
    const cracked = s.measured === s.secret;
    return {
      kicker: "Measured",
      title: cracked ? `Cracked it: ${s.measured}` : `${s.measured} isn't the code`,
      body: cracked
        ? `${s.queries} oracle call${s.queries === 1 ? "" : "s"} for ${s.n} bits. Asking one bit at a time takes ${s.n} questions.`
        : `The secret was ${s.secret}. The tiles show which bits came out wrong.`,
      next: <>Press <b>Undo</b> to go back before measuring, or <b>Reset</b> to start over</>,
    };
  }

  if (s.progress === null)
    return { kicker: "Off the usual order", title: "This order won't land on the secret", body: `Any order is allowed, but only H all, Oracle, H all reads the code in one go.${chance}`, next: <><b>Measure</b> to see what you get, or <b>Undo</b></> };

  switch (s.progress) {
    case 0:
      return s.mode === "learn"
        ? { kicker: "Learn mode", title: "Set the secret code", body: "Click any bit to flip it. Then find the whole code with a single oracle call.", next: <>Next: <b>H all</b> to start</> }
        : { kicker: "Step 1 · H all", title: "Every qubit is |0⟩", body: `Measuring now always reads ${"0".repeat(s.n)}. That says nothing about the secret.`, next: <>Next: <b>H all</b> to spread over every code</> };
    case 1:
      return { kicker: "Step 2 · Oracle", title: "Every code is equally likely", body: `H on each input qubit spreads the state over all ${2 ** s.n} codes at once, so one oracle call checks them all.${chance}`, next: <>Next: <b>Oracle</b>, your one question</> };
    case 2:
      return { kicker: "Step 3 · H again", title: "The secret is hiding in the signs", body: <>Each code x picked up a sign (−1)<sup>s·x</sup>. The chances still look flat because a sign doesn't change a chance.{chance}</>, next: <>Next: <b>H all</b> to turn the signs back into bits</> };
    default:
      return { kicker: "Step 4 · Measure", title: "The signs turned into the code", body: `The second H maps that sign pattern onto exactly one code: the secret.${chance}`, next: <>Next: <b>Measure</b> to read it</> };
  }
}

export default function CoachCard(props: CoachState) {
  const h = hintFor(props);
  return (
    <div className="flex flex-col" aria-live="polite">
      <div className="bubble">
        <h3 key={h.title} className="m-0 text-lg leading-tight font-bold motion-safe:animate-rise">{h.title}</h3>
        <p className="m-0 text-[15px]">{h.body}</p>
        {h.next && <div className="self-start rounded-lg bg-gold-l px-2.5 py-1 font-display text-[14px] font-medium text-[#7a4300] [&_b]:font-bold [&_b]:text-ink">{h.next}</div>}
      </div>
      <div className="mt-3.5 flex items-end gap-2">
        <Parrot className="ml-3 w-16" />
        <span className="mb-1 rounded-full bg-ink px-2.5 py-0.5 font-display text-xs font-semibold text-paper">Captain · {h.kicker}</span>
      </div>
    </div>
  );
}
