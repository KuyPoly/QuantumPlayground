// QFT: step-by-step hints from the Captain. Chances come from the backend response.

import type { ReactNode } from "react";
import { pct } from "../../../shared/ui/format";
import Parrot from "../../../shared/ui/Parrot";

export interface CoachState {
  mode: "learn" | "match";
  n: number;
  layers: number;
  swaps: number;
  /** Ops matching the correct order so far, or null once off it. */
  progress: number | null;
  /** Chance of measuring one of the tune's notes now; null in a match or before the backend answers. */
  chance: number | null;
  /** The tune's notes; shown in learn mode and after measuring. */
  notes: number[];
  /** Measured note (bin folded), or null before measuring. */
  measuredNote: number | null;
  found: boolean | null;
  /** You vs Quantum: the player checks notes, then quantum runs by itself. */
  solving?: { checks: number; found: boolean; gaveUp: boolean; botTurn?: boolean };
  /** Bot's steps, from the backend (matches with a bot). */
  bot?: { algorithm: string; steps: number };
}

interface Hint {
  kicker: string;
  title: string;
  body: ReactNode;
  next?: ReactNode;
}

const list = (notes: number[]) => notes.join(", ");

/** Why the current (off-path) circuit won't show the notes cleanly. */
function offPath(s: CoachState): { title: string; reason: string } {
  if (s.swaps > 0 && s.layers < s.n)
    return { title: "Swapped too early", reason: "The swap only fixes the bit order of the finished QFT. Before every layer is done it just shuffles a half-built transform." };
  if (s.swaps > 1) return { title: "Swapped twice", reason: "Two swaps undo each other, so the bits are back in reversed order and the peaks land on the wrong bins." };
  return { title: "Off the usual order", reason: "The recipe is every layer, then one swap, then measure." };
}

export function hintFor(s: CoachState): Hint {
  const chance = s.chance === null ? "" : ` Chance of measuring a note: ${pct(s.chance)}.`;
  const botLine = s.bot ? ` The bot's ${s.bot.algorithm.toUpperCase()} took ${s.bot.steps.toLocaleString()} steps.` : "";

  if (s.solving) {
    const { checks, found, gaveUp, botTurn } = s.solving;
    const qs = `${checks} check${checks === 1 ? "" : "s"}`;
    if (!found && !gaveUp)
      return checks === 0
        ? { kicker: "Your turn", title: "Find a note by ear", body: "Look at the waveform: a note k makes the wave repeat k times across the window. Type a note and press Check note. Each check is one step.", next: <>Tip: count the <b>big repeats</b> in the wave</> }
        : { kicker: qs, title: "Not that one, keep going", body: `A classical search checks notes one by one. There are ${2 ** (s.n - 1) - 1} possible notes.`, next: <>Type another note, or press <b>Give up</b></> };
    if (botTurn)
      return {
        kicker: "Bot's turn",
        title: found ? "Your turn is done. Now the bot plays" : "Bot's turn",
        body: `A classical computer can't guess: it computes every frequency bin of all ${2 ** s.n} samples (a DFT or FFT), then picks the strongest one.`,
      };
    if (s.measuredNote === null) return { kicker: "Quantum's turn", title: found ? "You found one! Now quantum plays" : "Quantum's turn", body: `It runs all ${s.n} layers, the swap and a measurement on the simulator.` };
    return {
      kicker: "Revealed",
      title: s.found ? `Quantum measured note ${s.measuredNote}` : `Quantum missed: note ${s.measuredNote}`,
      body: `The tune's notes were ${list(s.notes)}. You used ${qs}${found ? "" : " and gave up"}.${botLine}`,
    };
  }

  if (s.measuredNote !== null) {
    const full = s.layers === s.n && s.swaps === 1;
    return {
      kicker: "Measured",
      title: s.found ? `Found note ${s.measuredNote}` : `Note ${s.measuredNote} isn't in the tune`,
      body: s.found
        ? `The tune's notes are ${list(s.notes)}. One measurement gives one note; a classical FFT gives the whole spectrum.${botLine}`
        : `The tune's notes are ${list(s.notes)}. ${full ? "The circuit was right; on a noisy device a reading can still go wrong." : s.layers < s.n ? `Only ${s.layers} of ${s.n} layers were done, so the frequencies were still blurred.` : s.swaps === 0 ? "Without the swap the bits come out reversed, so the peaks were on the wrong bins." : offPath(s).reason}`,
      next: s.mode === "match" ? undefined : <>Press <b>Undo</b> to go back before measuring, or <b>Reset</b> to start over</>,
    };
  }

  if (s.progress === null) {
    const { title, reason } = offPath(s);
    return { kicker: "Off the usual order", title, body: `${reason}${chance}`, next: <><b>Undo</b> to fix it, or <b>Measure</b> to see what you get</> };
  }

  if (s.layers === 0)
    return s.mode === "learn"
      ? { kicker: "Learn mode", title: "Pick a tune, then find its notes", body: `This tune has notes ${list(s.notes)}. Right now the qubits hold the wave over time, so measuring reads a random moment, not a note.`, next: <>Next: <b>Next layer</b> to start the QFT</> }
      : { kicker: "Step 1 · Layers", title: "A hidden tune is loaded", body: "The qubits hold the wave over time. The QFT turns it into frequencies, one layer at a time.", next: <>Next: <b>Next layer</b> to start</> };

  if (s.layers < s.n)
    return {
      kicker: `Layer ${s.layers} of ${s.n}`,
      title: s.layers === 1 ? "The first layer is done" : "The spectrum is sharpening",
      body: `Each layer is one H plus controlled-phase gates that mix in the other qubits. Layer ${s.layers + 1} has ${s.n - s.layers} gate${s.n - s.layers === 1 ? "" : "s"}.${chance}`,
      next: <>Next: <b>Next layer</b> ({s.n - s.layers} to go)</>,
    };

  if (s.swaps === 0)
    return { kicker: "Step 2 · Swap", title: "Every layer is done", body: `The QFT is built, but it leaves the bits in reverse order, so each peak sits on the wrong bin.${chance}`, next: <>Next: <b>Swap</b> to fix the order</> };

  return { kicker: "Step 3 · Measure", title: "The peaks sit on the notes", body: `A note k shows up at bin k and at its mirror N − k. Both count.${chance}`, next: <>Next: <b>Measure</b> to read one note</> };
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
