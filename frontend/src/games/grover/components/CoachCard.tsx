// Grover: step-by-step coach hints from the Captain. Numbers come from the backend response.

import type { ReactNode } from "react";
import { pct } from "../../../shared/ui/format";
import Parrot from "../../../shared/ui/Parrot";

export interface CoachState {
  mode: "learn" | "match";
  picked: boolean;
  lastOp: string | null;
  rounds: number;
  optimal: number | null;
  /** Target probability from the backend; null in a match (hidden) or before the first response. */
  chance: number | null;
  measured: number | null;
  target: number | null;
  size: number;
  /** You vs Quantum: how many chests the player opened, and whether they found the treasure. */
  opening?: { opened: number; found: boolean; gaveUp?: boolean; bot?: { opened: number; found: boolean } };
  /** Bot vs Quantum: chests the classical bot opened (from the backend), shown after measuring. */
  bot?: number;
}

interface Hint {
  kicker: string;
  title: string;
  body: ReactNode;
  next?: ReactNode;
}

export function hintFor(s: CoachState): Hint {
  const chance = s.chance === null ? "" : ` The treasure's chance is ${pct(s.chance)}.`;

  if (s.mode === "learn" && !s.picked)
    return { kicker: "Learn mode", title: "Hide the treasure", body: `Pick any of the ${s.size} chests. You will watch Grover's search find it.`, next: "Click a chest on the board" };

  if (s.opening) {
    const { opened, found, gaveUp, bot } = s.opening;
    const yours = `You opened ${opened} chest${opened === 1 ? "" : "s"}`;
    const bots = bot ? ` The bot opened ${bot.opened} chest${bot.opened === 1 ? "" : "s"}, in order from chest 0.` : "";
    if (!found && !bot?.found && !gaveUp)
      return { kicker: "Your turn · classical search", title: bot ? "Take turns with the bot" : "Open chests to find the treasure", body: `${yours}.${bots} Opening chests one by one takes about ${s.size / 2} tries on average.`, next: "Click a chest on the board" };
    const searched = found ? `${yours} to find it` : bot?.found ? `The bot found it first, in chest ${s.target}` : `You gave up after ${opened} chest${opened === 1 ? "" : "s"}`;
    if (s.measured === null)
      return { kicker: "Quantum's turn", title: searched, body: `Now Grover's search runs the best circuit: ${s.optimal ?? "…"} rounds, one oracle call each.` };
    return {
      kicker: "Match over",
      title: s.measured === s.target ? `Quantum found it in ${s.rounds} oracle calls` : `Quantum opened chest ${s.measured}: empty`,
      body: `${yours}.${bots} Each opened chest counts as one step, like one oracle call.`,
    };
  }

  if (s.measured !== null) {
    const found = s.measured === s.target;
    const bot = s.bot === undefined ? "" : ` The classical bot opened ${s.bot} chest${s.bot === 1 ? "" : "s"}; you used ${s.rounds} oracle call${s.rounds === 1 ? "" : "s"}.`;
    return {
      kicker: "Measured",
      title: found ? `Found it: chest ${s.measured}` : `Chest ${s.measured} was empty`,
      body:
        (found
          ? `${s.rounds} round${s.rounds === 1 ? "" : "s"} were enough. Measuring picks a chest with probability amplitude².`
          : `The treasure was in chest ${s.target}. ${s.optimal === null ? "" : s.rounds < s.optimal ? "Too few rounds: the chance was still low." : s.rounds > s.optimal ? "Too many rounds: the chance fell again." : "Even at the best round there is a small chance to miss."}`) + bot,
      next: <>Press <b>Undo</b> to go back before measuring, or <b>Reset</b> to start over</>,
    };
  }

  if (s.lastOp === "oracle")
    return { kicker: "Step 2 · Diffuser", title: "The oracle flipped one sign", body: `The treasure's amplitude turned negative, but its chance stays the same, because (−a)² = a².${chance}`, next: <>Next: <b>Diffuser</b> to reflect about the average</> };

  if (s.rounds === 0)
    return { kicker: "Step 1 · Oracle", title: "Every chest is equally likely", body: `All ${s.size} chests start with the same chance, 1/${s.size}. Measuring now is a blind guess.${chance}`, next: <>Next: <b>Oracle</b> to mark the treasure</> };

  // Without a backend answer there's no optimal round yet, so don't judge the rounds.
  if (s.optimal === null)
    return { kicker: `Round ${s.rounds}`, title: "Waiting for the simulator", body: "The results come from the backend. Once it answers, the Captain can tell you how close you are.", next: <>Next: <b>Oracle</b>, then <b>Diffuser</b></> };

  const opt = s.optimal;
  if (s.rounds < opt)
    return { kicker: `Round ${s.rounds} of ${opt}`, title: "The treasure is growing", body: `Each round turns the state closer to the treasure.${chance} ${opt - s.rounds} more round${opt - s.rounds === 1 ? "" : "s"} to the best stop.`, next: <>Next: <b>Oracle</b>, then <b>Diffuser</b></> };

  if (s.rounds === opt)
    return { kicker: `Round ${s.rounds} · best stop`, title: "Best moment to measure", body: `The arrow is closest to 90°.${chance}`, next: <>Next: <b>Measure</b> now</> };

  return { kicker: `Round ${s.rounds} · overshoot`, title: "Too many rounds", body: `The arrow turned past 90°, so the chance falls again. Grover is a rotation, not a ladder.${chance}`, next: <><b>Undo</b> back to round {opt}, or <b>Measure</b> anyway</> };
}

export default function CoachCard(props: CoachState) {
  const h = hintFor(props);
  return (
    // A chat message from the Captain: message box (corner squared toward the avatar), avatar on the right.
    <div className="flex items-end gap-2" aria-live="polite">
      <div className="min-w-0 flex-1">
        {/* Phone: min height, long hints grow the card. lg: fixed height, since this card sizes the grid row
            above the board; a growing hint would resize the board on every step. Overflow scrolls the body. */}
        <div className="flex min-h-47 flex-col gap-1 rounded-2xl rounded-br-sm border-3 border-wood-d bg-paper px-3.5 py-2.5 text-ink shadow-[var(--lip)] lg:h-52">
          <span className="self-start rounded-full bg-ink px-2.5 py-0.5 font-display text-xs font-semibold text-paper">Captain · {h.kicker}</span>
          <h3 key={h.title} className="m-0 text-base leading-tight font-bold motion-safe:animate-rise">{h.title}</h3>
          <p className="m-0 text-sm lg:min-h-0 lg:overflow-y-auto">{h.body}</p>
          {h.next && <div className="mt-auto self-start rounded-lg bg-gold-l px-2.5 py-1 font-display text-[13px] font-medium text-[#7a4300] [&_b]:font-bold [&_b]:text-ink">{h.next}</div>}
        </div>
      </div>
      {/* Mirrored so the Captain faces the message. */}
      <Parrot className="w-14 flex-none -scale-x-100" />
    </div>
  );
}
