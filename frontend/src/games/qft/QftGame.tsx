// Melody Detective: setup → intro (Learn / Start match) → play. Every button sends the full op list to the
// backend (the QFT runs on Qiskit Aer) and the spectrum shows the returned probabilities.

import { useEffect, useState } from "react";
import { toTokens } from "../../shared/sim/circuit";
import { sfx } from "../../shared/ui/audio";
import CircuitView from "../../shared/ui/CircuitView";
import { pct } from "../../shared/ui/format";
import GameSetup from "../../shared/ui/GameSetup";
import Intro, { type IntroStep } from "../../shared/ui/Intro";
import Lamp from "../../shared/ui/Lamp";
import Menu, { ICONS } from "../../shared/ui/Menu";
import ResultModal from "../../shared/ui/ResultModal";
import Stepper from "../../shared/ui/Stepper";
import CoachCard from "./components/CoachCard";
import GuessPanel from "./components/GuessPanel";
import Layers from "./components/Layers";
import Scoreboard from "./components/Scoreboard";
import Spectrum from "./components/Spectrum";
import Waveform from "./components/Waveform";
import { canApply, correctOrder, foundNote, gatesSoFar, guessingOver, hasBot, isMeasured, layersDone, matchResult, measuredBin, noteChance, probabilities, progress, swapsDone, useQft, userFound, userSolves, type QftOp } from "./store";
import { TUNES, fold } from "./tunes";

const INTRO_STEPS: IntroStep[] = [
  { key: "1", name: "Next layer", gate: "H + controlled-phase gates", does: "Adds the next QFT layer: an H on one qubit, then phase gates that mix in the qubits below it.", learn: "Each layer sorts the wave a little more by frequency." },
  { key: "2", name: "Swap", gate: "Reverse the qubit order", does: "The QFT leaves the bits reversed. The swaps put them back.", learn: "Swap only after every layer is done." },
  { key: "3", name: "Measure", gate: "Read all qubits", does: "Reads one frequency bin, picked with probability amplitude².", learn: "Note k shows up at bin k and at its mirror N − k." },
  { key: "U", name: "Undo · Reset", gate: "Change your circuit", does: "Remove the last step, or start again from the loaded tune.", learn: "Measure after a few layers and see the blurry result." },
];

// Highlighted maths row (same as the other games).
const HI = "rounded-r-md !border-gold-d bg-gold-l font-bold";

const LABELS = { qft_layer: "Layer", swap: "Swap", measure: "Measure" };

const NAMES = { user: "You", bot: "Bot", quantum: "Quantum" };

const ACTIONS: { op: QftOp; key: string; label: string; sub: string }[] = [
  { op: "qft_layer", key: "1", label: "Next layer", sub: "H + phase gates" },
  { op: "swap", key: "2", label: "Swap", sub: "Fix the bit order" },
  { op: "measure", key: "3", label: "Measure", sub: "Read one note" },
];

export default function QftGame() {
  const s = useQft();
  const [helpOpen, setHelpOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false); // the player opens it after looking at the spectrum

  const found = foundNote(s);
  const done = matchResult(s) !== null; // a decided match can't be undone

  // Close the results pop-up when a match starts or ends (the store saves the result).
  useEffect(() => setResultOpen(false), [done]);

  // Sound when a measurement comes back.
  useEffect(() => {
    if (found !== null) (found ? sfx.good : sfx.bad)();
  }, [found]);

  // Keyboard: 1 / 2 / 3 run the steps, U undoes.
  useEffect(() => {
    if (!s.mode || helpOpen || done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, select, textarea")) return;
      const action = ACTIONS.find((a) => a.key === e.key);
      if (action) s.apply(action.op);
      else if (e.key.toLowerCase() === "u") s.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s, helpOpen, done]);

  if (!s.settings) {
    return (
      <div className="theme-qft">
        <GameSetup
          title="Melody Detective"
          intro="Find the notes hidden in a sound. Compare the classical DFT/FFT with the Quantum Fourier Transform."
          onStart={s.configure}
        />
      </div>
    );
  }

  const n = s.settings.qubits;
  const size = 2 ** n;
  const learn = s.mode === "learn";
  const notes = s.tune?.notes ?? [];
  const bin = measuredBin(s);
  const measuredNote = bin === null ? null : fold(bin, size);
  const showNotes = learn || bin !== null; // match: hidden until measured
  const layers = layersDone(s);
  const swaps = swapsDone(s);
  const onPath = progress(s);
  const chance = learn ? noteChance(s) : null;
  const gates = gatesSoFar(s);
  const meta = s.response?.meta ?? {};
  const perLayer = Array.isArray(meta.gates_per_layer) ? (meta.gates_per_layer as number[]) : null;
  const totalGates = typeof meta.total_gates === "number" ? meta.total_gates : null;
  const success = isMeasured(s) ? s.response?.success_rate : undefined;
  const solving = userSolves(s); // You vs Quantum: the player checks notes, then quantum plays by itself
  const guessing = solving && !guessingOver(s);
  const withBot = hasBot(s);
  const result = matchResult(s);
  const scored = (who: "user" | "bot" | "quantum") => result?.results.find((r) => r.competitor === who) ?? null;
  const classical = s.response?.classical ?? null;
  const step = solving ? (guessing ? 0 : isMeasured(s) ? 2 : 1) : isMeasured(s) ? 3 : layers < n ? 0 : swaps === 0 ? 1 : 2;

  const act = (op: QftOp) => {
    sfx.click();
    s.apply(op);
  };

  // The suggested next move (learn mode), ringed on the dock.
  const next = onPath === null ? undefined : correctOrder(n)[onPath];
  const hot = learn && !s.loading && next && canApply(s, next) ? next : undefined;

  return (
    <div className="theme-qft game-screen flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <Menu game="qft" title="Melody Detective" subtitle={`Quantum Fourier Transform · ${size} samples · ${n} qubits`} onBack={s.leave} onHelp={() => setHelpOpen(true)}>
        <Stepper steps={solving ? ["Your guesses", "Quantum's turn", "Measured"] : ["Layers", "Swap", "Measure"]} current={step} />
      </Menu>

      <section className="grid flex-1 gap-3 px-3 pt-3 pb-3 sm:px-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3 lg:min-h-0">
          <div className="glass flex flex-col overflow-hidden lg:min-h-0 lg:flex-1">
            <div className="flex min-h-[58px] items-center gap-3 px-4 py-2">
              <Lamp state={found !== null ? (found ? "ok" : "bad") : s.loading ? "on" : "off"} label={found !== null ? (found ? "Found a note" : "Not a note") : s.loading ? "Running" : "Idle"} />
              <div className="min-w-0">
                <b className="block font-display text-[15px] font-semibold">{learn ? "Learn mode" : "Match"}</b>
                <span className="block truncate text-[13px] text-glass-t">
                  {showNotes ? `${s.tune?.name ?? "Tune"} · notes ${notes.join(", ")}` : guessing ? "Tune hidden · check notes until you find one" : "Tune hidden · find one of its notes"}
                </span>
              </div>
              <span className="flex-1" />
              {done && (
                <button className="btn pri h-9 px-3 text-sm motion-safe:animate-pop" onClick={() => setResultOpen(true)}>
                  See results
                </button>
              )}
              {s.loading && <span className="hidden text-xs text-glass-t motion-safe:animate-pulse sm:inline">Running on the simulator…</span>}
              {chance !== null && (
                <div className="lcd text-right">
                  <b key={chance} className="block font-display text-[22px] leading-none font-semibold text-lcd-on tabular-nums motion-safe:animate-pop">{pct(chance)}</b>
                  <span className="block text-xs">Note chance</span>
                </div>
              )}
            </div>
            {s.error && (
              <p className="m-0 flex items-center gap-3 bg-neg/20 px-4 py-2 font-bold text-[#ffd0c9]" role="alert">
                {s.error}
                <button className="btn ml-auto h-8 text-xs" onClick={s.retry}>
                  Try again
                </button>
              </p>
            )}
            <div className="flex flex-col gap-4 overflow-y-auto bg-glass-2/40 px-3 py-4 sm:px-6 lg:min-h-0 lg:flex-1">
              {learn && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pick a tune">
                  <span className="mr-1 font-display text-[13px] font-semibold text-gold-l">Tune</span>
                  {TUNES.map((t) => (
                    <button key={t.id} className="btn h-8 px-2.5 text-xs" aria-pressed={s.tune?.id === t.id} disabled={s.ops.length > 0 || s.loading} onClick={() => s.pickTune(t.id)}>
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
              {solving && (
                <GuessPanel
                  maxNote={size / 2 - 1}
                  guesses={s.guesses.map((note) => ({ note, hit: notes.includes(note) }))}
                  open={guessing && s.response !== null && !s.loading}
                  onGuess={s.guess}
                  onGiveUp={s.giveUp}
                />
              )}
              <Waveform notes={notes} size={size} />
              <Spectrum size={size} probabilities={probabilities(s)} notes={showNotes ? notes : null} measured={bin} hidden={solving && bin === null} />
              <Layers n={n} layers={layers} swaps={swaps} gatesPerLayer={perLayer} />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-xs text-glass-t">
              <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-pos align-[-1px]" />frequency bin</span>
              {showNotes && <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-target align-[-1px]" />tune's note (and its mirror)</span>}
              <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-neg align-[-1px]" />measured bin</span>
            </div>
          </div>

          <div className={`flex-none items-start justify-center gap-2 sm:gap-6 ${solving ? "hidden" : "flex"}`}>
            {ACTIONS.map((a) => (
              <div key={a.op} className="flex w-[78px] flex-col items-center gap-1.5 sm:w-[120px]">
                <button className={`rb flex-col gap-0 ${hot === a.op ? "hot" : ""}`} disabled={!canApply(s, a.op) || s.loading} onClick={() => act(a.op)} aria-keyshortcuts={a.key}>
                  <span className="text-xs font-semibold opacity-75">{a.key}</span>
                  {a.label}
                </button>
                <span className="bcap">{a.sub}</span>
              </div>
            ))}
            <div className="flex flex-col gap-2 self-center">
              <button className="btn h-9 px-3 text-sm" onClick={s.undo} disabled={s.ops.length === 0 || done} aria-keyshortcuts="U">
                {ICONS.undo} Undo
              </button>
              <button className="btn h-9 px-3 text-sm" onClick={s.reset} disabled={s.ops.length === 0 || done}>
                {ICONS.reset} Reset
              </button>
            </div>
          </div>

          <CircuitView
            tokens={s.ops.length ? [{ label: "Tune" }, ...toTokens(s.ops, LABELS, "measure")] : []}
            empty={solving ? "quantum plays after your turn" : "Tune loaded into the qubits"}
            note={gates === null ? undefined : `${gates} gate${gates === 1 ? "" : "s"}`}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <CoachCard
            mode={learn ? "learn" : "match"}
            n={n}
            layers={layers}
            swaps={swaps}
            progress={onPath}
            chance={chance}
            notes={notes}
            measuredNote={measuredNote}
            found={found}
            solving={solving ? { checks: s.guesses.length, found: userFound(s), gaveUp: s.gaveUp } : undefined}
            bot={withBot && classical && bin !== null ? { algorithm: s.classical, steps: classical.steps } : undefined}
          />
          {s.mode === "match" && (
            <Scoreboard
              user={solving ? { label: "You", steps: s.guesses.length, detail: "note checks", correct: guessing ? null : userFound(s) } : undefined}
              bot={
                withBot
                  ? {
                      label: "Bot",
                      steps: classical?.steps ?? null,
                      detail: `${s.classical.toUpperCase()} over all ${size} samples`,
                      correct: scored("bot")?.correct ?? null,
                      algorithm: s.classical,
                      locked: s.ops.length > 0 || s.guesses.length > 0 || s.loading,
                      onPick: s.setClassical,
                    }
                  : undefined
              }
              quantum={{ label: "Quantum", steps: scored("quantum")?.steps ?? gates, detail: "gates in the circuit", correct: scored("quantum")?.correct ?? null }}
              winner={result ? (result.winner === null ? null : NAMES[result.winner]) : undefined}
            />
          )}
          <div className="card gap-1.5 p-4">
            <h3 className="m-0 text-base font-bold">The maths, live</h3>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1 [&_dd]:m-0 [&_dd]:border-l-3 [&_dd]:border-transparent [&_dd]:px-2 [&_dd]:py-px [&_dd]:font-math [&_dd]:text-[15px] [&_dt]:text-[12px] [&_dt]:text-ink-soft">
              <dt>samples</dt>
              <dd>N = 2<sup>{n}</sup> = {size}</dd>
              <dt>layers done</dt>
              <dd className={layers === n ? HI : undefined}>
                {layers} / {n}
              </dd>
              <dt>your gates</dt>
              <dd>
                {gates ?? "…"}
                {totalGates !== null && ` of ${totalGates} (full QFT)`}
              </dd>
              <dt>classical DFT</dt>
              <dd>N² = {(size * size).toLocaleString()} steps</dd>
              <dt>classical FFT</dt>
              <dd>N·log₂N = {(size * n).toLocaleString()} steps</dd>
              {success && (
                <>
                  <dt>success rate (shots)</dt>
                  <dd className={HI}>
                    ideal {pct(success.ideal)}
                    {success.noisy !== null && ` · noisy ${pct(success.noisy)}`}
                  </dd>
                </>
              )}
            </dl>
          </div>
        </aside>
      </section>

      {result && resultOpen && <ResultModal result={result} onPlayAgain={() => s.begin("match")} onBack={s.leave} />}

      {(s.mode === null || helpOpen) && (
        <Intro
          title="Melody Detective · Quantum Fourier Transform"
          sub={`A tune of ${size} samples hides a few notes. A classical FFT needs N·log₂N = ${(size * n).toLocaleString()} steps; the QFT needs ${n} layers.`}
          steps={INTRO_STEPS}
          goal="Measure one of the tune's notes."
          rule="Build every layer, swap once, then measure."
          onStart={() => {
            setHelpOpen(false);
            s.begin("match");
          }}
          onLearn={() => {
            setHelpOpen(false);
            s.begin("learn");
          }}
          onClose={s.mode === null ? undefined : () => setHelpOpen(false)}
        />
      )}
    </div>
  );
}
