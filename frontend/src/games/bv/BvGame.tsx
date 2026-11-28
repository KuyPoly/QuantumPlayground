// Secret Code: setup → intro (Learn / Start match) → play. Every button sends the full op list to the
// backend (BV runs on Qiskit Aer) and the page shows the returned probabilities.

import { useEffect, useState } from "react";
import { toTokens } from "../../shared/sim/circuit";
import { useProfile } from "../../shared/store/profile";
import { sfx } from "../../shared/ui/audio";
import CircuitView from "../../shared/ui/CircuitView";
import { pct } from "../../shared/ui/format";
import GameSetup from "../../shared/ui/GameSetup";
import Intro, { type IntroStep } from "../../shared/ui/Intro";
import Lamp from "../../shared/ui/Lamp";
import Menu, { ICONS } from "../../shared/ui/Menu";
import ResultModal from "../../shared/ui/ResultModal";
import Stepper from "../../shared/ui/Stepper";
import CodeLock from "./components/CodeLock";
import CoachCard from "./components/CoachCard";
import ProbChart from "./components/ProbChart";
import QuestionPanel from "./components/QuestionPanel";
import { explain } from "./explain";
import { CORRECT_ORDER, canApply, isMeasured, measuredCode, probabilities, progress, queries, secretChance, toSaved, useBv, userSolves, matchResult, type BvOp } from "./store";

const INTRO_STEPS: IntroStep[] = [
  { key: "1", name: "H all", gate: "Hadamard on every input qubit", does: "Spreads the state over every possible code at once.", learn: "One question can now check all codes together." },
  { key: "2", name: "Oracle", gate: "CNOT into the helper per 1-bit", does: "Gives each code x the sign (−1)^(s·x). Chances don't change.", learn: "The answer is stored in phases you can't see yet." },
  { key: "3", name: "Measure", gate: "Read the input qubits", does: "Reads one code, picked with probability amplitude².", learn: "Put a second H all before it to turn signs into bits." },
  { key: "U", name: "Undo · Reset", gate: "Change your circuit", does: "Remove the last step, or start again from all |0⟩.", learn: "Try a wrong order and see what you read." },
];

// Highlighted maths row (same as Treasure Hunt).
const HI = "rounded-r-md !border-gold-d bg-gold-l font-bold";

const LABELS = { h_all: "H all", oracle: "Oracle", measure: "Measure" };

const ACTIONS: { op: BvOp; key: string; sub: string }[] = [
  { op: "h_all", key: "1", sub: "Spread over every code" },
  { op: "oracle", key: "2", sub: "Ask your one question" },
  { op: "measure", key: "3", sub: "Read the code" },
];

export default function BvGame() {
  const s = useBv();
  const [helpOpen, setHelpOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false); // the player opens it after looking at the board

  const measured = measuredCode(s);
  const result = matchResult(s);
  const done = result !== null;

  // Save each finished match once. `done` only flips back on Play again / Back.
  useEffect(() => {
    setResultOpen(false);
    if (!done || !s.settings) return;
    const { saved, xp } = toSaved(result, s.settings, userSolves(s));
    useProfile.getState().addResult(saved, xp);
  }, [done]); // only on the finish, not on every re-render

  useEffect(() => {
    if (measured !== null) (measured === s.secret ? sfx.good : sfx.bad)();
  }, [measured, s.secret]);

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
      <div className="theme-bv">
        <GameSetup
          title="Secret Code"
          intro="Discover a hidden n-bit code. A classical solver needs n questions; Bernstein–Vazirani needs just one."
          onStart={s.configure}
        />
      </div>
    );
  }

  const n = s.settings.qubits;
  const learn = s.mode === "learn";
  const showSecret = learn || measured !== null; // match: hidden until measured
  const chance = learn ? secretChance(s) : null;
  const success = isMeasured(s) ? s.response?.success_rate : undefined;
  const onPath = progress(s);
  const asked = queries(s);
  const solving = userSolves(s); // You vs Quantum: the player asks questions, quantum runs by itself
  const asking = solving && s.guess === null;
  const flip = (i: number) => s.secret && s.setSecret(s.secret.slice(0, i) + (s.secret[i] === "1" ? "0" : "1") + s.secret.slice(i + 1));

  const act = (op: BvOp) => {
    sfx.click();
    s.apply(op);
  };

  // The suggested next move (learn mode), ringed on the dock.
  const next = onPath === null ? undefined : CORRECT_ORDER[onPath];
  const hot = learn && !s.loading && next && canApply(s, next) ? next : undefined;

  return (
    <div className="theme-bv game-screen flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <Menu game="bv" title="Secret Code" subtitle={`Bernstein–Vazirani · ${n}-bit code · ${n} qubits + 1 helper`} onBack={s.leave} onHelp={() => setHelpOpen(true)}>
        {solving ? (
          <Stepper steps={["Ask", "Guess", "Quantum's turn"]} current={s.guess === null ? (s.questions.length ? 1 : 0) : measured === null ? 2 : 3} />
        ) : (
          <Stepper steps={["H all", "Oracle", "H again", "Measure"]} current={onPath ?? -1} />
        )}
      </Menu>

      <section className="grid flex-1 gap-3 px-3 pt-3 pb-3 sm:px-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3 lg:min-h-0">
          <div className="glass flex flex-col overflow-hidden lg:min-h-0 lg:flex-1">
            <div className="flex min-h-[58px] items-center gap-3 px-4 py-2">
              <Lamp
                state={measured !== null ? (measured === s.secret ? "ok" : "bad") : s.loading ? "on" : "off"}
                label={measured !== null ? (measured === s.secret ? "Code cracked" : "Wrong code") : s.loading ? "Running" : "Idle"}
              />
              <div className="min-w-0">
                <b className="block font-display text-[15px] font-semibold">{learn ? "Learn mode" : "Match"}</b>
                <span className="block truncate text-[13px] text-glass-t">
                  {learn ? (s.ops.length ? "Secret locked in" : "Click a bit to flip it") : measured !== null ? `The code was ${s.secret}` : asking ? "Code hidden · ask questions, then guess" : "Code hidden"}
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
                  <span className="block text-xs">Secret chance</span>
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
            <div className="flex flex-col justify-center-safe gap-6 overflow-y-auto bg-glass-2 px-3 py-6 sm:px-6 lg:min-h-0 lg:flex-1">
              <CodeLock n={n} secret={showSecret ? s.secret : null} measured={measured} onFlip={learn && s.ops.length === 0 ? flip : undefined} />
              {asking ? (
                <QuestionPanel n={n} questions={s.questions} onAsk={s.ask} onGuess={s.submitGuess} />
              ) : (
                <ProbChart n={n} probabilities={probabilities(s)} secret={showSecret ? s.secret : null} hidden={!learn && measured === null} />
              )}
            </div>
          </div>

          <div className={`flex-none items-start justify-center gap-2 sm:gap-6 ${solving ? "hidden" : "flex"}`}>
            {ACTIONS.map((a) => (
              <div key={a.op} className="flex w-[78px] flex-col items-center gap-1.5 sm:w-[120px]">
                <button className={`rb flex-col gap-0 ${hot === a.op ? "hot" : ""}`} disabled={!canApply(s, a.op) || s.loading} onClick={() => act(a.op)} aria-keyshortcuts={a.key}>
                  <span className="text-xs font-semibold opacity-75">{a.key}</span>
                  {LABELS[a.op]}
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
            tokens={toTokens(s.ops, LABELS, "measure")}
            empty={solving ? "quantum plays after your guess" : `all ${n} qubits |0⟩ · helper |−⟩`}
            note={`${asked} oracle call${asked === 1 ? "" : "s"}`}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <CoachCard mode={learn ? "learn" : "match"} n={n} progress={onPath} queries={asked} chance={chance} secret={s.secret} measured={measured} verdict={explain(s.ops)} solving={solving ? { asked: s.questions.length, guess: s.guess } : undefined} />
          <div className="card gap-1.5 p-4">
            <h3 className="m-0 text-base font-bold">The maths, live</h3>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1 [&_dd]:m-0 [&_dd]:border-l-3 [&_dd]:border-transparent [&_dd]:px-2 [&_dd]:py-px [&_dd]:font-math [&_dd]:text-[15px] [&_dt]:text-[12px] [&_dt]:text-ink-soft">
              <dt>possible codes</dt>
              <dd>N = 2<sup>{n}</sup> = {2 ** n}</dd>
              <dt>oracle</dt>
              <dd>f(x) = s · x mod 2</dd>
              <dt>classical questions</dt>
              <dd>{n}, one per bit</dd>
              <dt>your oracle calls</dt>
              <dd className={asked === 1 && onPath !== null ? HI : undefined}>{asked}</dd>
              <dt>recipe</dt>
              <dd>H · Oracle · H</dd>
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
          title="Secret Code · Bernstein–Vazirani"
          sub={`A hidden ${n}-bit code s. Asking about one bit at a time takes ${n} questions; the quantum circuit reads all of it with one.`}
          steps={INTRO_STEPS}
          goal="Measure the secret code. Use as few oracle calls as you can."
          rule="Each Oracle call is one question. H all and Measure are free."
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
