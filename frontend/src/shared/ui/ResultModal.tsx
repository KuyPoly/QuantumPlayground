// Shared UI: ResultModal.
// End-of-game screen: who won, each competitor's steps and answer, and quantum's success rate.
// It only displays a MatchResult; match.ts (D-3) already decided everything.

import { useEffect } from "react";
import type { Competitor, MatchResult } from "../sim/match";
import { pct } from "./format";
import Parrot from "./Parrot";

const NAMES: Record<Competitor, string> = { user: "You", bot: "Classical bot", quantum: "Quantum" };
const ICONS: Record<Competitor, string> = { user: "🧑", bot: "🤖", quantum: "⚛️" };

/** The big title and the one-line reason under it. Pure function, so it's easy to test. */
export function headline(result: MatchResult): { title: string; reason: string } {
  const { winner, results } = result;
  const quantum = results.find((r) => r.competitor === "quantum");

  if (winner === null) {
    return { title: "Nobody found the answer", reason: "Every competitor got it wrong this time." };
  }

  const title = winner === "user" ? "You win! 🎉" : `${NAMES[winner]} wins!`;

  if (winner !== "quantum" && quantum && !quantum.correct) {
    return { title, reason: "Quantum measured the wrong answer too often (success rate under 50%)." };
  }

  const best = results.find((r) => r.competitor === winner)!.steps;
  const tied = results.filter((r) => r.correct && r.steps === best).length > 1;
  return { title, reason: tied ? "A tie on steps, and quantum wins ties." : "Fewest steps with the correct answer." };
}

interface Props {
  result: MatchResult; // from buildMatchResult (D-3)
  onPlayAgain: () => void; // the game page decides what these do
  onBack: () => void;
}

export default function ResultModal({ result, onPlayAgain, onBack }: Props) {
  // Escape key = Back to setup
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onBack();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  const { title, reason } = headline(result);
  const { ideal, noisy } = result.successRate;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0e2a36]/60 p-4 motion-safe:animate-fade sm:p-6">
      <div
        className="flex max-h-[calc(100dvh-32px)] w-full max-w-[640px] flex-col gap-4 overflow-auto rounded-[18px] border-4 border-wood-d bg-paper p-5 text-ink shadow-[0_8px_0_rgb(60_35_10/0.4)] motion-safe:animate-rise sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
      >
        {/* 1. Who won and why, announced by the parrot */}
        <div className="flex items-center gap-3">
          <Parrot className="w-16" />
          <div>
            <h2 id="result-title" className="m-0 font-display text-[28px] leading-tight font-bold">
              {title}
            </h2>
            <p className="m-0 text-ink-soft">{reason}</p>
          </div>
        </div>

        {/* 2. One column per competitor (2 or 3) */}
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${result.results.length}, minmax(0, 1fr))` }}>
          {result.results.map((r) => {
            const won = r.competitor === result.winner;
            return (
              <div
                key={r.competitor}
                className={`rounded-xl border-2 p-3 ${won ? "border-gold-d bg-gold-l" : "border-opt-line bg-opt"}`}
              >
                <p className="m-0 font-display font-bold">
                  {ICONS[r.competitor]} {NAMES[r.competitor]} {won && "🏆"}
                </p>
                <p className="m-0 font-mono text-2xl font-bold">{r.steps}</p>
                <p className="m-0 text-sm text-ink-soft">steps</p>
                <p className={`m-0 mt-1 text-sm font-semibold ${r.correct ? "text-ok" : "text-bad"}`}>
                  {r.correct ? "✅ correct" : "❌ wrong"}
                </p>
              </div>
            );
          })}
        </div>

        {/* 3. Quantum's success rate: ideal always, noisy only when noise was on */}
        <div className="rounded-xl border-2 border-opt-line bg-opt p-3">
          <p className="m-0 font-display font-bold">Quantum success rate (correct shots ÷ shots)</p>
          <div className="mt-1 flex gap-6 font-mono">
            <span>
              Ideal <b className="text-lg">{pct(ideal)}</b>
            </span>
            {noisy !== null && (
              <span>
                Noisy <b className="text-lg">{pct(noisy)}</b>
              </span>
            )}
          </div>
        </div>

        {/* 4. Buttons */}
        <div className="flex justify-end gap-3">
          <button className="btn ghost" onClick={onBack}>
            Back to setup
          </button>
          <button className="btn pri" onClick={onPlayAgain} autoFocus>
            Play again
          </button>
        </div>
      </div>
    </div>
  );
}