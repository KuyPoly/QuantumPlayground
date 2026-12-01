// Compare → Noise tab (D-8): all three algorithms side by side, showing how success falls as the error rate grows.
// Every curve comes from GET /api/noise; nothing is calculated here.

import { useEffect, useState } from "react";
import { pct } from "../../shared/ui/format";
import { GAME_ART } from "../../shared/ui/art";
import { NOISE_CHANNELS, type GameId, type NoiseChannel } from "../../shared/types";
import { curvePoints, loadNoiseSweep, tolerance, xFor, yFor, type ChartBox, type NoiseSweep } from "./noise";

const PANELS: { alg: GameId; algorithm: string; game: string }[] = [
  { alg: "grover", algorithm: "Grover's search", game: "Treasure Hunt" },
  { alg: "bv", algorithm: "Bernstein–Vazirani", game: "Secret Code" },
  { alg: "qft", algorithm: "Quantum Fourier transform", game: "Melody Detective" },
];

// Small chart for a one-third-wide panel; text stays readable because the box is close to its real size.
const MINI: ChartBox = { width: 320, height: 210, pad: 34 };
const X_TICKS = [
  { eps: 0.0001, label: "0.01%" },
  { eps: 0.001, label: "0.1%" },
  { eps: 0.01, label: "1%" },
  { eps: 0.1, label: "10%" },
];
const Y_TICKS = [0, 0.5, 1];
const MARK = 0.01; // the error rate highlighted in every panel
const CHART_BOX = "aspect-[320/210] w-full rounded-lg bg-paper";

export default function NoiseTab() {
  const [n, setN] = useState(7);
  const [channel, setChannel] = useState<NoiseChannel>("depolarizing");

  return (
    <>
      {/* One row of shared controls: qubits, channel, and the legend for all three charts */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segment label="Qubits" options={[7, 8].map((q) => ({ value: q, label: `${q}` }))} value={n} onChange={setN} />
        <Segment label="Channel" options={NOISE_CHANNELS.map((c) => ({ value: c.value, label: c.label }))} value={channel} onChange={setChannel} />
        <div className="ml-auto flex items-center gap-4 text-sm text-ink-soft">
          <span className="flex items-center gap-2">
            <span className="w-5 border-t-2 border-dashed border-pos" /> No noise
          </span>
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-5 rounded bg-neg" /> With noise
          </span>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {PANELS.map((p) => (
          <SweepPanel key={p.alg} {...p} n={n} channel={channel} />
        ))}
      </div>

      <p className="m-0 text-xs text-ink-soft">
        Across: error rate per gate (log scale). Up: success rate. More gates means more chances for an error, so deeper circuits fall sooner.
      </p>
    </>
  );
}

/** A small row of buttons that works like a radio group (same look as the Compare tabs). */
function Segment<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex items-center gap-2" role="radiogroup" aria-label={label}>
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button key={o.value} role="radio" aria-checked={o.value === value} className={`btn h-8 px-3 text-xs ${o.value === value ? "pri" : "ghost"}`} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One algorithm: its name, two numbers, and its noise curve. Loads on its own, so a slow Grover doesn't hold up the others. */
function SweepPanel({ alg, algorithm, game, n, channel }: { alg: GameId; algorithm: string; game: string; n: number; channel: NoiseChannel }) {
  const [sweep, setSweep] = useState<NoiseSweep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const loading = !sweep && !error;

  // While loading, count the seconds so a long wait (Grover at 8 qubits) visibly makes progress.
  useEffect(() => {
    if (!loading) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [loading, alg, n, channel]);

  // Reload when the qubits or channel change; ignore an old answer that arrives after a newer request.
  useEffect(() => {
    let live = true;
    setSweep(null);
    setError(null);
    loadNoiseSweep(alg, n, channel).then(
      (s) => live && setSweep(s),
      (e) => live && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [alg, n, channel, attempt]);

  const markIndex = sweep ? sweep.eps.findIndex((e) => Math.abs(e - MARK) < 1e-9) : -1;
  const atMark = sweep && markIndex >= 0 ? sweep.success[markIndex] : null;
  const halfUpTo = sweep ? tolerance(sweep) : null;

  return (
    <section className="flex flex-col gap-3 rounded-xl border-2 border-opt-line bg-opt p-3">
      <header className="flex items-center gap-3">
        <img src={GAME_ART[alg]} alt="" className="size-10 flex-none object-contain" draggable={false} />
        <div className="min-w-0 leading-tight">
          <p className="m-0 text-xs text-ink-soft">{algorithm}</p>
          <h3 className="m-0 font-display text-lg font-bold">{game}</h3>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-paper px-3 py-2">
          <p className="m-0 text-xs text-ink-soft">Gates</p>
          {sweep ? <p className="m-0 font-mono text-xl font-bold tabular-nums">{sweep.gates.toLocaleString("en-US")}</p> : <Bone className="my-1 h-5 w-16" />}
        </div>
        <div className="rounded-lg bg-paper px-3 py-2">
          <p className="m-0 text-xs text-ink-soft">Keeps 50% up to</p>
          {sweep ? (
            <p className="m-0 font-mono text-xl font-bold text-gold-d tabular-nums">{halfUpTo === null ? "never" : pct(halfUpTo)}</p>
          ) : (
            <Bone className="my-1 h-5 w-14" />
          )}
        </div>
      </div>

      {error ? (
        <div className={`${CHART_BOX} flex flex-col items-center justify-center gap-2 p-3 text-center`} role="alert">
          <p className="m-0 text-sm font-bold">{error}</p>
          <button className="btn h-8 text-xs" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </div>
      ) : !sweep ? (
        <ChartSkeleton seconds={seconds} />
      ) : (
        <svg viewBox={`0 0 ${MINI.width} ${MINI.height}`} className={CHART_BOX} role="img" aria-label={`${game}: success rate against error rate`}>
          {Y_TICKS.map((v) => (
            <g key={v}>
              <line x1={MINI.pad} x2={MINI.width - MINI.pad} y1={yFor(v, MINI)} y2={yFor(v, MINI)} className="stroke-rule" />
              <text x={MINI.pad - 5} y={yFor(v, MINI) + 4} textAnchor="end" className="fill-ink-soft font-mono text-[12px]">{`${v * 100}%`}</text>
            </g>
          ))}
          {X_TICKS.map((t) => (
            <text key={t.eps} x={xFor(t.eps, MINI)} y={MINI.height - MINI.pad + 18} textAnchor="middle" className="fill-ink-soft font-mono text-[12px]">{t.label}</text>
          ))}

          {/* Guide at 1% error, the same point in every panel */}
          <line x1={xFor(MARK, MINI)} x2={xFor(MARK, MINI)} y1={MINI.pad} y2={MINI.height - MINI.pad} strokeDasharray="2 3" className="stroke-ink-soft/50" />

          <line x1={MINI.pad} x2={MINI.width - MINI.pad} y1={yFor(sweep.ideal, MINI)} y2={yFor(sweep.ideal, MINI)} strokeDasharray="6 4" strokeWidth={2} className="stroke-pos" />
          <polyline points={curvePoints(sweep, MINI)} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-neg" />
          {sweep.eps.map((e, i) => (
            <circle key={e} cx={xFor(e, MINI)} cy={yFor(sweep.success[i], MINI)} r={i === markIndex ? 4.5 : 2.5} className="fill-neg">
              <title>{`error ${pct(e)} → success ${pct(sweep.success[i])}`}</title>
            </circle>
          ))}
          {atMark !== null && (
            <text x={xFor(MARK, MINI) + 7} y={Math.max(yFor(atMark, MINI) - 7, MINI.pad + 10)} className="fill-ink font-mono text-[13px] font-bold">
              {pct(atMark)}
            </text>
          )}
        </svg>
      )}
    </section>
  );
}

/** A grey placeholder block that gently pulses while data is loading. */
export function Bone({ className }: { className: string }) {
  return <span className={`block rounded bg-chip motion-safe:animate-pulse ${className}`} aria-hidden="true" />;
}

/** Placeholder with the chart's exact shape: grid lines, a faint curve and a seconds counter. */
function ChartSkeleton({ seconds }: { seconds: number }) {
  const midX = (MINI.width - 2 * MINI.pad) / 2 + MINI.pad;
  return (
    <div className={`${CHART_BOX} relative`} role="status" aria-label="Loading the noise curve">
      <svg viewBox={`0 0 ${MINI.width} ${MINI.height}`} className="absolute inset-0 size-full motion-safe:animate-pulse" aria-hidden="true">
        {Y_TICKS.map((v) => (
          <g key={v}>
            <rect x={MINI.pad - 26} y={yFor(v, MINI) - 4} width={20} height={8} rx={3} className="fill-chip" />
            <line x1={MINI.pad} x2={MINI.width - MINI.pad} y1={yFor(v, MINI)} y2={yFor(v, MINI)} className="stroke-chip" strokeWidth={2} />
          </g>
        ))}
        {X_TICKS.map((t) => (
          <rect key={t.eps} x={xFor(t.eps, MINI) - 14} y={MINI.height - MINI.pad + 9} width={28} height={8} rx={3} className="fill-chip" />
        ))}
        <path
          d={`M ${MINI.pad} ${yFor(0.95, MINI)} C ${midX} ${yFor(0.95, MINI)}, ${midX} ${yFor(0.1, MINI)}, ${MINI.width - MINI.pad} ${yFor(0.05, MINI)}`}
          fill="none"
          strokeWidth={3}
          strokeLinecap="round"
          className="stroke-chip"
        />
      </svg>
      <p className="absolute inset-x-0 bottom-[28%] m-0 text-center text-xs text-ink-soft">
        Simulating 13 noise levels · <span className="font-mono tabular-nums">{seconds}s</span>
      </p>
    </div>
  );
}
