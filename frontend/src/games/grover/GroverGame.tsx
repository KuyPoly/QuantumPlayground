// Treasure Hunt: setup → intro (Learn / Start match) → play. Every button sends the full op list to the
// backend (Grover runs on Qiskit Aer) and the board shows the returned probabilities.

import { useEffect, useState } from "react";
import { sfx } from "../../shared/ui/audio";
import { bin, deg, pct } from "../../shared/ui/format";
import GameSetup from "../../shared/ui/GameSetup";
import Histogram from "../../shared/ui/Histogram";
import Intro, { type IntroStep } from "../../shared/ui/Intro";
import Lamp from "../../shared/ui/Lamp";
import Menu, { ICONS } from "../../shared/ui/Menu";
import ResultModal from "../../shared/ui/ResultModal";
import Stepper from "../../shared/ui/Stepper";
import ArrowView from "./components/ArrowView";
import Board from "./components/Board";
import CircuitCard from "./components/CircuitCard";
import CoachCard from "./components/CoachCard";
import RoundsPopup from "./components/RoundsPopup";
import {
  botChests,
  botFound,
  canApply,
  isMeasured,
  matchResult,
  measuredChest,
  oracleCalls,
  probabilities,
  roundChances,
  roundsDone,
  searchOver,
  targetChance,
  useGrover,
  userFound,
  userSolves,
  type GroverOp,
} from "./store";

const INTRO_STEPS: IntroStep[] = [
  { key: "1", name: "Oracle", gate: "Phase flip on the target", does: "Flips the sign of the treasure's amplitude. Its chance stays the same.", learn: "A phase is information a measurement cannot see." },
  { key: "2", name: "Diffuser", gate: "Inversion about the mean", does: "Reflects every amplitude about the average, so the flipped treasure jumps up.", learn: "Interference moves chance into the answer." },
  { key: "3", name: "Measure", gate: "Read all qubits", does: "Opens one chest, picked with probability amplitude².", learn: "Stop after about π/4·√N rounds. More rounds overshoot." },
  { key: "U", name: "Undo · Reset", gate: "Change your circuit", does: "Remove the last step, or start again from the equal superposition.", learn: "Try too few, the best and too many rounds and compare." },
];

// Highlighted maths row.
const HI = "rounded-r-md !border-gold-d bg-gold-l font-bold";

const LABELS = { oracle: "Oracle", diffuser: "Diffuser", measure: "Measure" };

const ACTIONS: { op: GroverOp; key: string; sub: string }[] = [
  { op: "oracle", key: "1", sub: "Mark the treasure" },
  { op: "diffuser", key: "2", sub: "Reflect about the mean" },
  { op: "measure", key: "3", sub: "Open one chest" },
];

export default function GroverGame() {
  const s = useGrover();
  const [helpOpen, setHelpOpen] = useState(false);
  const [roundsOpen, setRoundsOpen] = useState(false);

  const measured = measuredChest(s);
  const lastOp = s.ops.at(-1) ?? null;
  const result = matchResult(s);
  const done = result !== null;

  // Sound when a measurement comes back.
  useEffect(() => {
    if (measured !== null) (measured === s.target ? sfx.good : sfx.bad)();
  }, [measured, s.target]);

  // Keyboard: 1 / 2 / 3 run the steps, U undoes.
  useEffect(() => {
    if (!s.mode || helpOpen || roundsOpen || done) return; // done: U must not undo a finished match
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, select, textarea")) return;
      const action = ACTIONS.find((a) => a.key === e.key);
      if (action) s.apply(action.op);
      else if (e.key.toLowerCase() === "u") s.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s, helpOpen, roundsOpen, done]);

  if (!s.settings) {
    return (
      <div className="theme-grover">
        <GameSetup
          title="Treasure Hunt"
          intro="Find the hidden treasure among 2ⁿ chests. Grover's search needs about √N looks; a classical search needs about N/2."
          onStart={s.configure}
        />
      </div>
    );
  }

  const n = s.settings.qubits;
  const size = 2 ** n;
  const meta = s.response?.meta ?? {};
  const theta = typeof meta.theta === "number" ? meta.theta : null;
  const optimal = typeof meta.optimal_rounds === "number" ? meta.optimal_rounds : null;
  const rounds = roundsDone(s);
  const learn = s.mode === "learn";
  const picked = s.target !== null;
  const solving = userSolves(s); // You vs Quantum: the player opens chests, then quantum plays
  const found = searchOver(s); // you or the bot opened the treasure
  const bot = botChests(s); // You vs Bot vs Quantum: the bot opens one chest after each of yours
  const threeWay = solving && s.settings.match === "user-bot-quantum";
  const showTarget = learn || measured !== null || found; // match: hidden until found or measured
  const chance = learn ? targetChance(s) : null;
  const success = isMeasured(s) ? s.response?.success_rate : undefined;
  // Histogram: shot counts after measuring (noisy if there is noise), otherwise the current probabilities.
  const final = isMeasured(s) ? s.response?.final : undefined;
  const counts = final?.noisy?.counts ?? final?.ideal?.counts;
  const shots = Object.values(counts ?? {}).reduce((sum, c) => sum + c, 0);
  const bars = shots > 0 ? Array.from({ length: size }, (_, i) => (counts![bin(i, n)] ?? 0) / shots) : probabilities(s);
  const barsTitle = shots > 0 ? `${final?.noisy ? "Noisy" : "Ideal"} results, ${shots} shots` : "Chance per chest";
  const step = isMeasured(s) ? 3 : solving ? (found ? 1 : 0) : lastOp === "oracle" ? 1 : optimal !== null && rounds >= optimal ? 2 : 0;

  const act = (op: GroverOp) => {
    sfx.click();
    s.apply(op);
  };

  // The suggested next move (learn mode), ringed on the dock.
  const next = ACTIONS[step]?.op;
  const hot = learn && !s.loading && next && canApply(s, next) ? next : undefined;

  return (
    <div className="theme-grover game-screen flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <Menu game="grover" title="Treasure Hunt" subtitle={`Grover's search · ${size} chests · ${n} qubits`} onBack={s.leave} onHelp={() => setHelpOpen(true)}>
        <Stepper steps={solving ? [threeWay ? "Take turns" : "Open chests", "Quantum's turn", "Measure"] : ["Oracle", "Diffuser", "Measure"]} current={step} />
      </Menu>

      {/* lg: row 1 = board | tabs (same height), row 2 = dock | Captain. Phone: board, dock, tabs, Captain. */}
      <section className="grid flex-1 gap-3 px-3 pt-3 pb-3 sm:px-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[minmax(0,1fr)_auto]">
          <div className="card flex min-w-0 flex-col gap-0 overflow-hidden !p-0 lg:min-h-0">
            <div className="flex min-h-[58px] items-center gap-3 px-4 py-2">
              <Lamp
                state={measured !== null ? (measured === s.target ? "ok" : "bad") : s.loading ? "on" : "off"}
                label={measured !== null ? (measured === s.target ? "Found the treasure" : "Empty chest") : s.loading ? "Running" : "Idle"}
              />
              <div className="min-w-0">
                <b className="block font-display text-[15px] font-semibold">{learn ? "Learn mode" : "Match"}</b>
                <span className="block truncate text-[13px] text-ink-soft">
                  {learn ? (picked ? `Treasure in chest ${s.target}` : "Pick a chest for the treasure") : measured !== null || found ? `Treasure in chest ${s.target}` : solving ? `Treasure hidden · ${s.opened.length} chest${s.opened.length === 1 ? "" : "s"} opened${threeWay ? ` · bot ${bot.length}` : ""}` : "Treasure hidden"}
                </span>
              </div>
              <span className="flex-1" />
              {s.loading && <span className="hidden text-xs text-ink-soft motion-safe:animate-pulse sm:inline">Running on the simulator…</span>}
              {chance !== null && (
                <div className="lcd text-right">
                  <b key={chance} className="block font-display text-[22px] leading-none font-semibold text-lcd-on tabular-nums motion-safe:animate-pop">{pct(chance)}</b>
                  <span className="block text-xs">Treasure chance</span>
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
            <Board
              n={n}
              probabilities={probabilities(s)}
              target={showTarget ? s.target : null}
              measured={measured}
              hidden={!learn && measured === null}
              onPick={learn && s.ops.length === 0 ? s.pickTarget : solving && !found && s.response ? s.open : undefined}
              opened={solving ? s.opened : undefined}
              botOpened={bot}
              note={
                learn && s.ops.length === 0 ? "Click a chest to hide the treasure there."
                : solving && !found ? (threeWay ? "Take turns: open a chest, then the bot opens the next one in order." : "Click chests to open them, one at a time.")
                : !learn && measured === null && !solving ? "Probabilities hidden, like on real hardware. Count your rounds."
                : undefined
              }
            />
            <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-xs text-ink-soft">
              <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-[rgb(var(--glow))] align-[-1px] ring-1 ring-ink-soft/40" />brighter chest: higher chance</span>
              <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-target align-[-1px] ring-2 ring-gold-d ring-inset" />treasure</span>
              <span><i className="mr-1.5 inline-block size-3 rounded-full border-2 border-red align-[-2px]" />measured chest</span>
              {threeWay && <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] align-[-1px] ring-2 ring-sky ring-inset" />opened by the bot</span>}
            </div>
          </div>

          <div className="flex min-w-0 flex-col max-lg:order-2 lg:min-h-0">
            <CircuitCard n={n} ops={s.ops} labels={LABELS} target={showTarget ? s.target : null} calls={oracleCalls(s)}
              histogram={
                bars.length > 0 ? (
                  <Histogram values={bars} target={showTarget ? s.target : null} title={barsTitle} noun="chests" label={(i) => `chest ${i}`} />
                ) : (
                  <p className="m-0 text-center text-[12px] text-ink-soft">{learn && !picked ? "Pick a chest for the treasure first." : "No results yet."}</p>
                )
              }
            >
              <ArrowView theta={theta} rounds={rounds} optimal={optimal} />
              <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1 [&_dd]:m-0 [&_dd]:border-l-3 [&_dd]:border-transparent [&_dd]:px-2 [&_dd]:py-px [&_dd]:font-math [&_dd]:text-[15px] [&_dt]:text-[12px] [&_dt]:text-ink-soft">
                <dt>chests</dt>
                <dd>N = 2<sup>{n}</sup> = {size}</dd>
                <dt>start angle</dt>
                <dd>θ = asin(1/√N) = {theta === null ? "…" : deg(theta)}</dd>
                <dt>best number of rounds</dt>
                <dd className={rounds === optimal ? HI : undefined}>k = ⌊π / 4θ⌋ = {optimal ?? "…"}</dd>
                <dt>rounds done</dt>
                <dd>{rounds}</dd>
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
              {learn && (
                <button className="btn ghost h-8 self-start px-2.5 text-xs" onClick={() => setRoundsOpen(true)}>
                  Rounds so far
                </button>
              )}
            </CircuitCard>
          </div>

          {/* sm+: equal side columns keep the three round buttons centred under the board, Undo/Reset sit to the right. */}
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
              {solving ? (
                <button className="btn h-9 px-3 text-sm" onClick={s.giveUp} disabled={found || !s.response || s.loading}>
                  {ICONS.cross} Give up
                </button>
              ) : (
                <>
                  <button className="btn h-9 px-3 text-sm" onClick={s.undo} disabled={s.ops.length === 0} aria-keyshortcuts="U">
                    {ICONS.undo} Undo
                  </button>
                  <button className="btn h-9 px-3 text-sm" onClick={s.reset} disabled={s.ops.length === 0}>
                    {ICONS.reset} Reset
                  </button>
                  <button className="btn h-9 px-3 text-sm" onClick={s.skip} disabled={!canApply(s, "measure") || s.loading} title="Run the best circuit and measure">
                    {ICONS.next} Skip
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="min-w-0 max-lg:order-3">
            <CoachCard mode={learn ? "learn" : "match"} picked={picked} lastOp={lastOp} rounds={rounds} optimal={optimal} chance={chance} measured={measured} target={s.target} size={size} opening={solving ? { opened: s.opened.length, found: userFound(s), gaveUp: s.gaveUp, bot: threeWay ? { opened: bot.length, found: botFound(s) } : undefined } : undefined} bot={!learn && !solving ? s.response?.classical?.steps : undefined} />
          </div>
      </section>

      {result && <ResultModal result={result} onPlayAgain={() => s.begin("match")} onBack={s.leave} />}

      {(s.mode === null || helpOpen) && (
        <Intro
          title="Treasure Hunt · Grover's search"
          sub={`One chest out of ${size} holds the treasure. A classical search opens chests one by one; Grover's search needs about √N rounds.`}
          steps={INTRO_STEPS}
          goal="Measure the treasure chest. Use the fewest oracle calls you can."
          rule="Each Oracle call is one query. Diffuser and Measure are free."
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
      {roundsOpen && <RoundsPopup chances={roundChances(s)} optimal={optimal} onClose={() => setRoundsOpen(false)} />}
    </div>
  );
}
