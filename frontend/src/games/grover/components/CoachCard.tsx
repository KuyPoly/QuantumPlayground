// Grover: step-by-step coach hints from Qubi. Numbers come from the backend response.

import type { ReactNode } from "react";
import { pct } from "../../../shared/ui/format";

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

  if (s.measured !== null) {
    const found = s.measured === s.target;
    return {
      kicker: "Measured",
      title: found ? `Found it: chest ${s.measured}` : `Chest ${s.measured} was empty`,
      body: found
        ? `${s.rounds} round${s.rounds === 1 ? "" : "s"} were enough. Measuring picks a chest with probability amplitude².`
        : `The treasure was in chest ${s.target}. ${s.optimal === null ? "" : s.rounds < s.optimal ? "Too few rounds: the chance was still low." : s.rounds > s.optimal ? "Too many rounds: the chance fell again." : "Even at the best round there is a small chance to miss."}`,
      next: <>Press <b>Undo</b> to go back before measuring, or <b>Reset</b> to start over</>,
    };
  }

  if (s.lastOp === "oracle")
    return { kicker: "Step 2 · Diffuser", title: "The oracle flipped one sign", body: `The treasure's amplitude turned negative, but its chance stays the same, because (−a)² = a².${chance}`, next: <>Next: <b>Diffuser</b> to reflect about the average</> };

  if (s.rounds === 0)
    return { kicker: "Step 1 · Oracle", title: "Every chest is equally likely", body: `All ${s.size} chests start with the same chance, 1/${s.size}. Measuring now is a blind guess.${chance}`, next: <>Next: <b>Oracle</b> to mark the treasure</> };

  // Without a backend answer there's no optimal round yet, so don't judge the rounds.
  if (s.optimal === null)
    return { kicker: `Round ${s.rounds}`, title: "Waiting for the simulator", body: "The results come from the backend. Once it answers, Qubi can tell you how close you are.", next: <>Next: <b>Oracle</b>, then <b>Diffuser</b></> };

  const opt = s.optimal;
  if (s.rounds < opt)
    return { kicker: `Round ${s.rounds} of ${opt}`, title: "The treasure is growing", body: `Each round turns the state closer to the treasure.${chance} ${opt - s.rounds} more round${opt - s.rounds === 1 ? "" : "s"} to the best stop.`, next: <>Next: <b>Oracle</b>, then <b>Diffuser</b></> };

  if (s.rounds === opt)
    return { kicker: `Round ${s.rounds} · best stop`, title: "Best moment to measure", body: `The arrow is closest to 90°.${chance}`, next: <>Next: <b>Measure</b> now</> };

  return { kicker: `Round ${s.rounds} · overshoot`, title: "Too many rounds", body: `The arrow turned past 90°, so the chance falls again. Grover is a rotation, not a ladder.${chance}`, next: <><b>Undo</b> back to round {opt}, or <b>Measure</b> anyway</> };
}

const QUBI = (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <line x1="20" y1="3" x2="20" y2="9" stroke="#4B3FC0" strokeWidth="2" />
    <circle cx="20" cy="3.5" r="2.5" fill="#FFC83D" />
    <rect x="5" y="9" width="30" height="26" rx="12" fill="#4B3FC0" />
    <rect x="9" y="14" width="22" height="15" rx="7" fill="#F8F7FF" />
    <circle cx="15.5" cy="21" r="2.4" fill="#221F4D" />
    <circle cx="24.5" cy="21" r="2.4" fill="#221F4D" />
  </svg>
);

export default function CoachCard(props: CoachState) {
  const h = hintFor(props);
  return (
    <div className="card coach" aria-live="polite">
      <div className="qb">
        {QUBI}
        <b>Qubi</b>
        <span className="k">{h.kicker}</span>
      </div>
      <h3>{h.title}</h3>
      <p>{h.body}</p>
      {h.next && <div className="nx">{h.next}</div>}
    </div>
  );
}
