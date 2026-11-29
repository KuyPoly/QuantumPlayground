// BV: step-by-step hints from the Captain. Chances come from the backend response.

import type { ReactNode } from "react";
import { pct } from "../../../shared/ui/format";
import Parrot from "../../../shared/ui/Parrot";
import type { Verdict } from "../explain";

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
  /** Whether the current op order reads the secret, and why (explain.ts). */
  verdict: Verdict;
  /** You vs Quantum: the player solves it classically, then quantum runs by itself. */
  solving?: { asked: number; guess: string | null };
}

interface Hint {
  kicker: string;
  title: string;
  body: ReactNode;
  next?: ReactNode;
}

export function hintFor(s: CoachState): Hint {
  const chance = s.chance === null ? "" : ` Chance of reading the secret: ${pct(s.chance)}.`;

  if (s.solving) {
    const { asked, guess } = s.solving;
    const qs = `${asked} question${asked === 1 ? "" : "s"}`;
    if (guess === null)
      return asked === 0
        ? { kicker: "Your turn", title: "Crack the code by asking", body: `Pick some bits and press Ask. Each answer is just one bit of information, so pinning down a ${s.n}-bit code takes ${s.n} questions.`, next: <>Tip: ask about <b>one bit at a time</b></> }
        : { kicker: qs, title: asked < s.n ? "Keep asking" : "You can know every bit now", body: asked < s.n ? `${s.n - asked} more single-bit question${s.n - asked === 1 ? "" : "s"} would pin down the rest.` : "If each question picked a different single bit, every answer is one bit of the code.", next: <>Type your guess and press <b>Lock in guess</b></> };
    if (s.measured === null)
      return { kicker: "Quantum's turn", title: "Quantum is on the simulator", body: "It runs H all, Oracle, H all: one oracle call for the whole code." };
    return {
      kicker: "Revealed",
      title: guess === s.secret ? "You cracked it" : "Your guess was off",
      body: `The code was ${s.secret}. You asked ${qs}; quantum asked 1.`,
    };
  }

  if (s.measured !== null) {
    const cracked = s.measured === s.secret;
    return {
      kicker: "Measured",
      title: cracked ? `Cracked it: ${s.measured}` : `${s.measured} isn't the code`,
      body: cracked
        ? `${s.queries} oracle call${s.queries === 1 ? "" : "s"} for ${s.n} bits. Asking one bit at a time takes ${s.n} questions.`
        : `The secret was ${s.secret}. ${s.verdict.works ? "The circuit was right; on a noisy device a few bits can still flip." : s.verdict.reason}`,
      next: s.mode === "match" ? <>Press <b>See results</b> to compare</> : <>Press <b>Undo</b> to go back before measuring, or <b>Reset</b> to start over</>,
    };
  }

  if (s.progress === null)
    return s.verdict.works
      ? { kicker: "Off the usual order", title: s.verdict.title, body: `${s.verdict.reason}${chance}`, next: <>Next: <b>Measure</b> to read it</> }
      : { kicker: "Off the usual order", title: s.verdict.title, body: `${s.verdict.reason}${chance}`, next: <><b>Undo</b> to fix it, or <b>Measure</b> to see what you get</> };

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
    // A chat message from the Captain (same as Treasure Hunt): message box, avatar on the right.
    <div className="flex items-end gap-2" aria-live="polite">
      <div className="min-w-0 flex-1">
        {/* Min height keeps short hints from shrinking the card; long hints grow it instead of scrolling. */}
        <div className="flex min-h-47 flex-col gap-1 rounded-2xl rounded-br-sm border-3 border-wood-d bg-paper px-3.5 py-2.5 text-ink shadow-[var(--lip)]">
          <span className="self-start rounded-full bg-ink px-2.5 py-0.5 font-display text-xs font-semibold text-paper">Captain · {h.kicker}</span>
          <h3 key={h.title} className="m-0 text-base leading-tight font-bold motion-safe:animate-rise">{h.title}</h3>
          <p className="m-0 text-sm">{h.body}</p>
          {h.next && <div className="mt-auto self-start rounded-lg bg-gold-l px-2.5 py-1 font-display text-[13px] font-medium text-[#7a4300] [&_b]:font-bold [&_b]:text-ink">{h.next}</div>}
        </div>
      </div>
      {/* Mirrored so the Captain faces the message. */}
      <Parrot className="w-14 flex-none -scale-x-100" />
    </div>
  );
}
