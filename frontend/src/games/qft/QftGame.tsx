// Melody Detective: setup → intro (Learn / Start match) → play. Every button sends the full op list to the
// backend (the QFT runs on Qiskit Aer) and the spectrum shows the returned probabilities.

import { useEffect, useState } from "react";
import { sfx } from "../../shared/ui/audio";
import { pct } from "../../shared/ui/format";
import GameSetup from "../../shared/ui/GameSetup";
import Intro, { type IntroStep } from "../../shared/ui/Intro";
import Lamp from "../../shared/ui/Lamp";
import Menu, { ICONS } from "../../shared/ui/Menu";
import ResultModal from "../../shared/ui/ResultModal";
import Stepper from "../../shared/ui/Stepper";
import CircuitCard from "./components/CircuitCard";
import CoachCard from "./components/CoachCard";
import BotTurn from "./components/BotTurn";
import GuessPanel from "./components/GuessPanel";
import Layers from "./components/Layers";
import PhaseView, { fmtDeg, rDeg } from "./components/PhaseView";
import Spectrum from "./components/Spectrum";
import Waveform from "./components/Waveform";
import {
  canApply,
  correctOrder,
  foundNote,
  gatesSoFar,
  hasBot,
  isMeasured,
  layersDone,
  matchResult,
  measuredBin,
  noteChance,
  probabilities,
  progress,
  swapsDone,
  useQft,
  threeWay,
  turn,
  userCorrect,
  userSolves,
  userSteps,
  userTests,
  type QftOp,
} from "./store";
import { TUNES, fold, noteNames, resonance } from "./tunes";

const INTRO_STEPS: IntroStep[] = [
  { key: "1", name: "Next layer", gate: "H + controlled-phase gates", does: "Adds the next QFT layer: an H on one qubit, then phase gates that mix in the qubits below it.", learn: "Each layer sorts the wave a little more by frequency." },
  { key: "2", name: "Swap", gate: "Reverse the qubit order", does: "The QFT leaves the bits reversed. The swaps put them back.", learn: "Swap only after every layer is done." },
  { key: "3", name: "Measure", gate: "Read all qubits", does: "Reads one frequency bin, picked with probability amplitude².", learn: "Note k shows up at bin k and at its mirror N − k." },
  { key: "U", name: "Undo · Reset", gate: "Change your circuit", does: "Remove the last step, or start again from the loaded tune.", learn: "Measure after a few layers and see the blurry result." },
];

// Highlighted maths row.
const HI = "rounded-r-md !border-gold-d bg-gold-l font-bold";

const LABELS = { qft_layer: "Next layer", swap: "Swap", measure: "Measure" };

const ALGORITHMS = [
  { value: "fft", label: "FFT", cost: "N·log₂N" },
  { value: "dft", label: "DFT", cost: "N²" },
] as const;

const ACTIONS: { op: QftOp; key: string; sub: string }[] = [
  { op: "qft_layer", key: "1", sub: "H + phase gates" },
  { op: "swap", key: "2", sub: "Fix the bit order" },
  { op: "measure", key: "3", sub: "Read one note" },
];

export default function QftGame() {
  const s = useQft();
  const [helpOpen, setHelpOpen] = useState(false);
  const [fork, setFork] = useState(4); // You vs Quantum: the selected tuning fork (A4)

  const found = foundNote(s);
  const result = matchResult(s);
  const done = result !== null;

  // Sound when a measurement comes back.
  useEffect(() => {
    if (found !== null) (found ? sfx.good : sfx.bad)();
  }, [found]);

  // Keyboard: 1 / 2 / 3 run the steps, U undoes.
  useEffect(() => {
    if (!s.mode || helpOpen || done) return; // done: U must not undo a finished match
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
  const meta = s.response?.meta ?? {};
  const perLayer = Array.isArray(meta.gates_per_layer) ? (meta.gates_per_layer as number[]) : null;
  const totalGates = typeof meta.total_gates === "number" ? meta.total_gates : null;
  const learn = s.mode === "learn";
  const notes = s.tune?.notes ?? [];
  const bin = measuredBin(s);
  const measuredNote = bin === null ? null : fold(bin, size);
  const showNotes = learn || bin !== null; // match: hidden until measured
  const layers = layersDone(s);
  const swaps = swapsDone(s);
  const onPath = progress(s);
  const gates = gatesSoFar(s);
  const solving = userSolves(s); // You vs Quantum: the player checks notes, then quantum plays by itself
  const guessing = solving && !s.submitted;
  // Each struck fork's match with the sound: the player's own classical test, not a quantum result.
  const strengths = new Map(s.struck.map((k) => [k, resonance(notes, k, size)]));
  const withBot = hasBot(s);
  const classical = s.response?.classical ?? null;
  const chance = learn ? noteChance(s) : null;
  const success = isMeasured(s) ? s.response?.success_rate : undefined;
  const three = threeWay(s); // You vs Bot vs Quantum: you, then the bot, then quantum
  const whose = turn(s);
  const turns = three ? ["Your turn", "Bot's turn", "Quantum's turn"] : ["Your turn", "Quantum's turn", "Measure"];
  const turnStep = whose === "you" ? 0 : whose === "bot" ? 1 : whose === "quantum" ? (three ? 2 : 1) : 3;
  const step = solving ? turnStep : isMeasured(s) ? 3 : layers < n ? 0 : swaps === 0 ? 1 : 2;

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
        <Stepper steps={solving ? turns : ["Layers", "Swap", "Measure"]} current={step} />
      </Menu>

      {/* lg: row 1 = board | tabs (same height), row 2 = dock | Captain. Phone: board, dock, tabs, Captain. */}
      <section className="grid flex-1 gap-3 px-3 pt-3 pb-3 sm:px-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[minmax(0,1fr)_auto]">
          <div className="card flex min-w-0 flex-col gap-0 overflow-hidden !p-0 lg:min-h-0">
            <div className="flex min-h-[58px] items-center gap-3 px-4 py-2">
              <Lamp state={found !== null ? (found ? "ok" : "bad") : s.loading ? "on" : "off"} label={found !== null ? (found ? "Found a note" : "Not a note") : s.loading ? "Running" : "Idle"} />
              <div className="min-w-0">
                <b className="block font-display text-[15px] font-semibold">{learn ? "Learn mode" : "Match"}</b>
                <span className="block truncate text-[13px] text-ink-soft">
                  {showNotes ? `${s.tune?.name ?? "Tune"} · ${noteNames(notes)}` : solving ? `Tune hidden · ${s.struck.length} fork${s.struck.length === 1 ? "" : "s"} struck · name every note` : "Tune hidden"}
                </span>
              </div>
              <span className="flex-1" />
              {s.loading && <span className="hidden text-xs text-ink-soft motion-safe:animate-pulse sm:inline">Running on the simulator…</span>}
              {withBot && (
                <div className="flex items-center gap-1 text-xs" role="group" aria-label="Bot algorithm">
                  <span className="mr-0.5 text-ink-soft">Bot uses</span>
                  {ALGORITHMS.map((a) => (
                    <button key={a.value} className="btn h-7 px-2 text-xs" aria-pressed={s.classical === a.value} disabled={s.ops.length > 0 || s.struck.length > 0 || s.picked.length > 0 || s.loading} onClick={() => s.setClassical(a.value)} title={`${a.label}: ${a.cost} steps`}>
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
              {chance !== null && (
                <div className="lcd text-right">
                  <b key={chance} className="block font-display text-[22px] leading-none font-semibold text-lcd-on tabular-nums motion-safe:animate-pop">{pct(chance)}</b>
                  <span className="block text-xs">Note chance</span>
                </div>
              )}
            </div>
            {s.error && (
              <p className="m-0 flex items-center gap-3 bg-neg/20 px-4 py-2 font-bold text-bad" role="alert">
                {s.error}
                <button className="btn ml-auto h-8 text-xs" onClick={s.retry}>
                  Try again
                </button>
              </p>
            )}
            {/* lg: the board fills the card; if a small screen still can't fit it, it scrolls inside instead of cutting off. */}
            <div className="deck flex min-h-[420px] flex-col gap-2.5 px-4 py-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">

              {learn && (
                <div className="flex flex-none flex-wrap items-center gap-1.5" role="group" aria-label="Pick a tune">
                  <span className="mr-1 font-display text-[13px] font-semibold text-ink">Tune</span>
                  {TUNES.map((t) => (
                    <button key={t.id} className="btn h-8 px-2.5 text-xs" aria-pressed={s.tune?.id === t.id} disabled={s.ops.length > 0 || s.loading} onClick={() => s.pickTune(t.id)}>
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
              {/* Your turn, then again at the end with the answer marked; the bot's panel takes its place in between. */}
              {(whose === "you" || whose === "done") && (
                <GuessPanel
                  size={size}
                  fork={fork}
                  onFork={setFork}
                  strengths={strengths}
                  tests={userTests(s)}
                  picked={s.picked}
                  open={guessing && s.response !== null && !s.loading}
                  reveal={guessing ? null : notes}
                  onStrike={() => {
                    sfx.click();
                    s.strike(fork);
                  }}
                  onToggle={s.togglePick}
                  onSubmit={s.submit}
                />
              )}
              {whose === "bot" && classical && <BotTurn algorithm={s.classical} steps={classical.steps} answer={classical.answer} size={size} onDone={s.finishBot} />}
              <Waveform notes={notes} size={size} fork={guessing ? fork : null} />
              <Spectrum size={size} probabilities={probabilities(s)} notes={showNotes ? notes : null} measured={bin} hidden={solving && bin === null} />
              <Layers n={n} layers={layers} swaps={swaps} gatesPerLayer={perLayer} />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-xs text-ink-soft">
              <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-sea align-[-1px]" />frequency bin</span>
              {showNotes && <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-gold-d align-[-1px]" />tune's note (and its mirror)</span>}
              <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-neg align-[-1px]" />measured bin</span>
            </div>
          </div>

          <div className="flex min-w-0 flex-col max-lg:order-2 lg:min-h-0">
            <CircuitCard n={n} ops={s.ops} notes={showNotes ? notes : null} gates={gates}>
              <PhaseView n={n} layers={layers} />
              <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1 [&_dd]:m-0 [&_dd]:border-l-3 [&_dd]:border-transparent [&_dd]:px-2 [&_dd]:py-px [&_dd]:font-math [&_dd]:text-[15px] [&_dt]:text-[12px] [&_dt]:text-ink-soft">
                <dt>samples</dt>
                <dd>N = 2<sup>{n}</sup> = {size}</dd>
                <dt>this layer</dt>
                <dd>{layers === 0 ? "…" : layers === n ? `q0: H only` : `q${n - layers}: H + ${n - layers} R gate${n - layers === 1 ? "" : "s"}`}</dd>
                <dt>finest rotation</dt>
                <dd>R<sub>{n}</sub> = 360° / 2<sup>{n}</sup> = {fmtDeg(rDeg(n))}</dd>
                <dt>layers done</dt>
                <dd className={layers === n ? HI : undefined}>
                  {layers} / {n}
                </dd>
                <dt>your gates</dt>
                <dd>
                  {gates ?? "…"}
                  {totalGates !== null && ` of ${totalGates}`}
                </dd>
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
            </CircuitCard>
          </div>

          {/* sm+: equal side columns keep the three buttons centred under the board, Undo/Reset sit to the right. */}
          <div className="flex min-w-0 items-start justify-center gap-2 max-lg:order-1 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-6 lg:self-center">
            <span className="max-sm:hidden" />
            <div className="flex items-start gap-2 sm:gap-6">
            {ACTIONS.map((a) => (
              <div key={a.op} className="flex w-[78px] flex-col items-center gap-1.5 sm:w-[120px]">
                <button className={`rb flex-col gap-0 ${hot === a.op ? "hot" : ""}`} disabled={solving || !canApply(s, a.op) || s.loading} onClick={() => act(a.op)} aria-keyshortcuts={a.key}>
                  <span className="text-xs font-semibold opacity-75">{a.key}</span>
                  {LABELS[a.op]}
                </button>
                <span className="bcap">{a.sub}</span>
              </div>
            ))}
            </div>
            <div className="flex flex-col gap-2 self-center sm:justify-self-start">
              <button className="btn h-9 px-3 text-sm" onClick={s.undo} disabled={solving || s.ops.length === 0 || done} aria-keyshortcuts="U">
                {ICONS.undo} Undo
              </button>
              <button className="btn h-9 px-3 text-sm" onClick={s.reset} disabled={solving || s.ops.length === 0 || done}>
                {ICONS.reset} Reset
              </button>
            </div>
          </div>

          <div className="min-w-0 max-lg:order-3">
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
              solving={solving ? { strikes: s.struck.length, cost: userSteps(s), picked: s.picked, correct: userCorrect(s), submitted: s.submitted, botTurn: whose === "bot" } : undefined}
              bot={withBot && classical && bin !== null ? { algorithm: s.classical, steps: classical.steps } : undefined}
            />
          </div>
      </section>

      {result && <ResultModal result={result} onPlayAgain={() => s.begin("match")} onBack={s.leave} />}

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
