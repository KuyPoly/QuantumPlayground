// Shared UI: ResultModal.
// End-of-game screen: who won, each competitor's steps and answer, and quantum's success rate.
// It only displays a MatchResult; match.ts (D-3) already decided everything.

import { useEffect, type ReactNode } from "react";
import type { Competitor, MatchResult } from "../sim/match";
import { pct } from "./format";
import { ART, RIBBONS } from "./art";
import { ICONS as UI } from "./Menu";
import { NOISE_CHANNELS, NOISE_PROFILES } from "../types";

const NAMES: Record<Competitor, string> = { user: "You", bot: "Classical bot", quantum: "Quantum" };
const ICONS: Record<Competitor, ReactNode> = { user: UI.user, bot: UI.bot, quantum: UI.atom };

/** The big title and the one-line reason under it. Pure function, so it's easy to test. */
export function headline(result: MatchResult): { title: string; reason: string } {
  const { winner, results } = result;
  const quantum = results.find((r) => r.competitor === "quantum");

  if (winner === null) {
    return { title: "Nobody found the answer", reason: "Every competitor got it wrong this time." };
  }

  const title = winner === "user" ? "You win!" : `${NAMES[winner]} wins!`;

  if (winner !== "quantum" && quantum && !quantum.correct) {
    return { title, reason: "Quantum measured the wrong answer too often (success rate under 50%)." };
  }

  const best = results.find((r) => r.competitor === winner)!.steps;
  const tied = results.filter((r) => r.correct && r.steps === best).length > 1;
  return { title, reason: tied ? "A tie on steps, and quantum wins ties." : "Fewest steps with the correct answer." };
}

type Rates = { p1: number; p2: number; readout: number };

/** Levels shown with a friendlier name; "low" and "high" stay as they are. */
const LEVEL_NAMES: Record<string, string> = { ibm: "IBM Brisbane rates" };

/** One noise channel as text: its name + level, what it does, and the rates it used. Pure, so it's testable. */
export function channelLine(type: string, level: string, rates?: Rates): { name: string; what: string; where: string } {
  const info = NOISE_CHANNELS.find((c) => c.value === type);
  const name = `${info?.label ?? type}, ${LEVEL_NAMES[level] ?? level}`;
  const what = info?.description ?? "";
  let where = "";
  if (rates) {
    where =
      type === "readout"
        ? `${pct(rates.readout)} per measurement`
        : `${pct(rates.p1)} per 1-qubit gate, ${pct(rates.p2)} per 2-qubit gate`;
  }
  return { name, what, where };
}

/** One horizontal bar: label, filled to `value` (0 to 1), and the percentage. */
function Bar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="grid grid-cols-[56px_minmax(0,1fr)_64px] items-center gap-3">
      <span className="text-sm text-ink-soft">{label}</span>
      <span className="h-3 overflow-hidden rounded-full bg-chip">
        <span className={`block h-full rounded-full ${color}`} style={{ width: `${value * 100}%` }} />
      </span>
      <b className="text-right font-mono tabular-nums">{pct(value)}</b>
    </div>
  );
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
        {/* 1. Who won and why, centred; the title sits on a ribbon in the winner's colour */}
        <div className="text-center">
          <div className="min-w-0">
            {result.winner ? (
              <div
                className="mx-auto grid h-24 w-full max-w-[380px] place-items-center bg-contain bg-center bg-no-repeat px-14 pb-7"
                // The green ribbon is short, so it stretches to fit the title; the others keep their shape.
                // pb-7: the band's middle is ~35% down the image (tails hang below), so lift the text onto it.
                style={{
                  backgroundImage: `url(${RIBBONS[result.winner]})`,
                  backgroundSize: result.winner === "user" ? "100% 100%" : "contain",
                }}
              >
                <h2 id="result-title" className="m-0 text-center font-display text-2xl leading-tight font-bold text-white [text-shadow:0_2px_0_rgb(60_35_10/0.55)]">
                  {title}
                </h2>
              </div>
            ) : (
              <h2 id="result-title" className="m-0 font-display text-[28px] leading-tight font-bold">
                {title}
              </h2>
            )}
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
                <p className="m-0 flex items-center gap-1.5 font-display font-bold">
                  <span className="grid size-6 flex-none place-items-center rounded-full bg-wood text-ink [&_svg]:size-4">{ICONS[r.competitor]}</span>
                  {NAMES[r.competitor]}
                  {won && <img src={ART.trophy} alt="Winner" className="-my-1 ml-auto size-6 object-contain" />}
                </p>
                <p className="m-0 font-mono text-2xl font-bold">{r.steps}</p>
                <p className="m-0 text-sm text-ink-soft">steps</p>
                <p className={`m-0 mt-1 flex items-center gap-1 text-sm font-semibold [&_svg]:size-4 ${r.correct ? "text-ok" : "text-bad"}`}>
                  {r.correct ? UI.check : UI.cross}
                  {r.correct ? "correct" : "wrong"}
                </p>
              </div>
            );
          })}
        </div>

        {/* 3. Ideal vs noisy, same circuit: bars, then what each noise channel did */}
        <div className="flex flex-col gap-2 rounded-xl border-2 border-opt-line bg-opt p-3">
          <p className="m-0 font-display font-bold">
            Quantum success rate <span className="font-sans text-sm font-normal text-ink-soft">correct shots ÷ shots</span>
          </p>
          <Bar label="Ideal" value={ideal} color="bg-pos" />
          {noisy !== null && <Bar label="Noisy" value={noisy} color="bg-neg" />}

          {noisy !== null && (
            <div className="mt-1 border-t border-rule pt-2">
              <p className="m-0 text-sm font-semibold">
                Noise: {NOISE_PROFILES.find((p) => p.value === result.noise.profile)?.label ?? result.noise.profile}
                <span className="font-normal text-ink-soft"> · cost {pct(Math.max(0, ideal - noisy))} of the success rate</span>
              </p>
              <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
                {result.noise.channels.map((ch) => {
                  const line = channelLine(ch.type, ch.level, result.noise.parameters[ch.type] as Rates | undefined);
                  return (
                    <li key={ch.type} className="text-sm">
                      <b>{line.name}</b> <span className="text-ink-soft">{line.what}</span>
                      {line.where && <span className="block font-mono text-xs text-ink-soft">{line.where}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* 4. Buttons: picture buttons with their label underneath */}
        <div className="flex justify-end gap-4">
          <button className="flex flex-col items-center gap-1 rounded-xl border-0 bg-transparent p-1 font-display text-sm font-semibold text-ink transition-transform duration-100 ease-out active:translate-y-0.5" onClick={onBack}>
            <img src={ART.buttonHome} alt="" className="h-11 w-auto" draggable={false} />
            Back to setup
          </button>
          <button className="flex flex-col items-center gap-1 rounded-xl border-0 bg-transparent p-1 font-display text-sm font-semibold text-ink transition-transform duration-100 ease-out active:translate-y-0.5" onClick={onPlayAgain} autoFocus>
            <img src={ART.buttonRestart} alt="" className="h-11 w-auto" draggable={false} />
            Play again
          </button>
        </div>
      </div>
    </div>
  );
}