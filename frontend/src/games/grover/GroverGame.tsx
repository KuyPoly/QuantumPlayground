// Treasure Hunt: setup → intro (Learn / Start match) → play. Every button sends the full op list to the
// backend (Grover runs on Qiskit Aer) and the board shows the returned probabilities.

import { useEffect, useState } from "react";
import { toTokens } from "../../shared/sim/circuit";
import { sfx } from "../../shared/ui/audio";
import CircuitView from "../../shared/ui/CircuitView";
import { deg, pct } from "../../shared/ui/format";
import GameSetup from "../../shared/ui/GameSetup";
import Intro, { type IntroStep } from "../../shared/ui/Intro";
import Lamp from "../../shared/ui/Lamp";
import Menu from "../../shared/ui/Menu";
import Stepper from "../../shared/ui/Stepper";
import ArrowView from "./components/ArrowView";
import Board from "./components/Board";
import CoachCard from "./components/CoachCard";
import RoundsPopup from "./components/RoundsPopup";
import {
  canApply,
  isMeasured,
  measuredChest,
  oracleCalls,
  probabilities,
  roundChances,
  roundsDone,
  targetChance,
  useGrover,
  type GroverOp,
} from "./store";
import "./grover.css";

const INTRO_STEPS: IntroStep[] = [
  { key: "1", name: "Oracle", gate: "Phase flip on the target", does: "Flips the sign of the treasure's amplitude. Its chance stays the same.", learn: "A phase is information a measurement cannot see." },
  { key: "2", name: "Diffuser", gate: "Inversion about the mean", does: "Reflects every amplitude about the average, so the flipped treasure jumps up.", learn: "Interference moves chance into the answer." },
  { key: "3", name: "Measure", gate: "Read all qubits", does: "Opens one chest, picked with probability amplitude².", learn: "Stop after about π/4·√N rounds. More rounds overshoot." },
  { key: "U", name: "Undo · Reset", gate: "Change your circuit", does: "Remove the last step, or start again from the equal superposition.", learn: "Try too few, the best and too many rounds and compare." },
];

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

  // Sound when a measurement comes back.
  useEffect(() => {
    if (measured !== null) (measured === s.target ? sfx.good : sfx.bad)();
  }, [measured, s.target]);

  // Keyboard: 1 / 2 / 3 run the steps, U undoes.
  useEffect(() => {
    if (!s.mode || helpOpen || roundsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, select, textarea")) return;
      const action = ACTIONS.find((a) => a.key === e.key);
      if (action) s.apply(action.op);
      else if (e.key.toLowerCase() === "u") s.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s, helpOpen, roundsOpen]);

  if (!s.settings) {
    return (
      <div className="grover">
        <GameSetup
          title="Treasure Hunt"
          intro="Find the hidden treasure among 2^n chests. Grover's search needs about √N looks; a classical search needs about N/2."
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
  const showTarget = learn || measured !== null; // match: hidden until measured
  const chance = learn ? targetChance(s) : null;
  const success = isMeasured(s) ? s.response?.success_rate : undefined;
  const step = isMeasured(s) ? 3 : lastOp === "oracle" ? 1 : optimal !== null && rounds >= optimal ? 2 : 0;

  const act = (op: GroverOp) => {
    sfx.click();
    s.apply(op);
  };

  return (
    <div className="qp light theme-grover grover-game game-screen">
      <Menu game="grover" title="Treasure Hunt" subtitle={`Grover's search · ${size} chests · ${n} qubits`} onBack={s.leave} onHelp={() => setHelpOpen(true)}>
        <Stepper steps={["Oracle", "Diffuser", "Measure"]} current={step} />
      </Menu>

      <section className="game">
        <div className="col">
          <div className="stage">
            <div className="shead">
              <Lamp
                state={measured !== null ? (measured === s.target ? "ok" : "bad") : s.loading ? "on" : "off"}
                label={measured !== null ? (measured === s.target ? "Found the treasure" : "Empty chest") : s.loading ? "Running" : "Idle"}
              />
              <div className="mode">
                <b>{learn ? "Learn mode" : "Match"}</b>
                <span>
                  {learn ? (picked ? `Treasure in chest ${s.target}` : "Pick a chest for the treasure") : measured !== null ? `Treasure was in chest ${s.target}` : "Treasure hidden"}
                </span>
              </div>
              <span className="sp" />
              {s.loading && <span className="busy">Running on the simulator…</span>}
              {chance !== null && (
                <div className="chance">
                  <span>Treasure chance</span>
                  <b>{pct(chance)}</b>
                </div>
              )}
            </div>
            {s.error && (
              <p className="banner" role="alert">
                {s.error}
                <button className="btn" onClick={s.retry}>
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
              onPick={learn && s.ops.length === 0 ? s.pickTarget : undefined}
            />
            <div className="legend">
              <span><i className="sw glow" />brighter chest: higher chance</span>
              <span><i className="sw gold" />treasure</span>
              <span><i className="ring" />measured chest</span>
            </div>
          </div>

          <div className="actions">
            {ACTIONS.map((a) => (
              <button key={a.op} className="act" disabled={!canApply(s, a.op) || s.loading} onClick={() => act(a.op)} aria-keyshortcuts={a.key}>
                <span className="kbd">{a.key}</span>
                <b>{LABELS[a.op]}</b>
                <small>{a.sub}</small>
              </button>
            ))}
            <div className="acts2">
              <button className="btn" onClick={s.undo} disabled={s.ops.length === 0} aria-keyshortcuts="U">
                Undo
              </button>
              <button className="btn" onClick={s.reset} disabled={s.ops.length === 0}>
                Reset
              </button>
            </div>
          </div>

          <CircuitView
            tokens={s.ops.length ? [{ label: `H ⊗ ${n}` }, ...toTokens(s.ops, LABELS, "measure")] : []}
            empty={`H ⊗ ${n} · equal superposition`}
            note={`${oracleCalls(s)} oracle call${oracleCalls(s) === 1 ? "" : "s"}`}
          />
        </div>

        <aside className="rail">
          <CoachCard mode={learn ? "learn" : "match"} picked={picked} lastOp={lastOp} rounds={rounds} optimal={optimal} chance={chance} measured={measured} target={s.target} size={size} />
          <div className="card maths">
            <div className="mhead">
              <b>The maths, live</b>
              {learn && (
                <button className="btn ghost" onClick={() => setRoundsOpen(true)}>
                  Rounds so far
                </button>
              )}
            </div>
            <ArrowView theta={theta} rounds={rounds} optimal={optimal} />
            <dl className="mrows">
              <dt>chests</dt>
              <dd>N = 2<sup>{n}</sup> = {size}</dd>
              <dt>start angle</dt>
              <dd>θ = asin(1/√N) = {theta === null ? "…" : deg(theta)}</dd>
              <dt>best number of rounds</dt>
              <dd className={rounds === optimal ? "hi" : undefined}>k = ⌊π / 4θ⌋ = {optimal ?? "…"}</dd>
              <dt>rounds done</dt>
              <dd>{rounds}</dd>
              {success && (
                <>
                  <dt>success rate (shots)</dt>
                  <dd className="hi">
                    ideal {pct(success.ideal)}
                    {success.noisy !== null && ` · noisy ${pct(success.noisy)}`}
                  </dd>
                </>
              )}
            </dl>
          </div>
        </aside>
      </section>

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
