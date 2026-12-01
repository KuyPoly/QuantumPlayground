// Compare board: classical vs quantum cost (from the backend), the player's saved results, and the noise sweep.

import { useEffect, useState, type ReactNode } from "react";
import { useResults } from "../../shared/store/results";
import { pct } from "../../shared/ui/format";
import Parrot from "../../shared/ui/Parrot";
import { MATCH_TYPES, NOISE_PROFILES, type GameId, type MatchType } from "../../shared/types";
import { GAME_ART } from "../../shared/ui/art";
import { COST_QUBITS, loadCosts, type CostRow } from "./cost";
import NoiseTab, { Bone } from "./NoiseTab";

const GAMES: { value: GameId; label: string }[] = [
  { value: "grover", label: "Treasure Hunt" },
  { value: "bv", label: "Secret Code" },
  { value: "qft", label: "Melody Detective" },
];

const TABS = [
  { id: "cost", label: "Cost" },
  { id: "results", label: "Your results" },
  { id: "noise", label: "Noise" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const label = <T extends string>(list: { value: T; label: string }[], value: T) => list.find((x) => x.value === value)?.label ?? value;
const fmt = (x: number) => x.toLocaleString("en-US");

const TABLE = "w-full border-collapse text-left text-sm [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold";
const BODY = "bg-paper [&_td]:border-t [&_td]:border-rule [&_td]:px-3 [&_td]:py-2";
const SELECT = "h-9 rounded-lg border-2 border-opt-line bg-paper px-2 text-sm text-ink";

export default function CompareBoard() {
  const [tab, setTab] = useState<Tab>("cost");

  return (
    <>
      <h1 className="sign mb-4 sm:mb-6">Compare</h1>
      <section className="card mx-auto w-full max-w-5xl gap-3 motion-safe:animate-rise">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Compare">
          {TABS.map((t) => (
            <button key={t.id} id={`tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} className={`btn ${tab === t.id ? "pri" : "ghost"}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-3">
          {tab === "cost" && <CostTab />}
          {tab === "results" && <ResultsTab />}
          {tab === "noise" && <NoiseTab />}
        </div>
      </section>
    </>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-4 rounded-xl border-2 border-opt-line bg-opt px-6 py-6">
      <Parrot className="w-20" />
      <p className="m-0 max-w-xs font-display text-lg font-semibold">{children}</p>
    </div>
  );
}

// ---------- Cost ----------

/** One game's cost table: its columns, and which one is the quantum algorithm (shown in gold). */
type CostPanel = {
  alg: GameId;
  algorithm: string;
  game: string;
  columns: { label: string; value: (r: CostRow) => number; quantum?: boolean }[];
};

const COST_PANELS: CostPanel[] = [
  {
    alg: "grover",
    algorithm: "Grover's search",
    game: "Treasure Hunt",
    columns: [
      { label: "Linear search (worst)", value: (r) => r.grover.classical },
      { label: "Grover rounds", value: (r) => r.grover.quantum, quantum: true },
    ],
  },
  {
    alg: "bv",
    algorithm: "Bernstein–Vazirani",
    game: "Secret Code",
    columns: [
      { label: "Classical queries", value: (r) => r.bv.classical },
      { label: "BV queries", value: (r) => r.bv.quantum, quantum: true },
    ],
  },
  {
    alg: "qft",
    algorithm: "Quantum Fourier transform",
    game: "Melody Detective",
    columns: [
      { label: "DFT", value: (r) => r.qft.dft },
      { label: "FFT", value: (r) => r.qft.fft },
      { label: "QFT gates", value: (r) => r.qft.quantum, quantum: true },
    ],
  },
];

function CostTab() {
  const [rows, setRows] = useState<CostRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true; // ignore the answer if the tab was closed meanwhile
    setError(null);
    loadCosts().then(
      (r) => live && setRows(r),
      (e) => live && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <>
      <div>
        <h2 className="m-0 text-xl font-bold">Classical vs quantum cost</h2>
        <p className="m-0 text-sm text-ink-soft">Steps each side needs for n qubits (N = 2ⁿ items). Numbers come from the backend.</p>
      </div>
      {error ? (
        <p className="m-0 flex items-center gap-3 rounded-xl bg-neg/20 px-4 py-2 font-bold" role="alert">
          {error}
          <button className="btn ml-auto h-8 text-xs" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {COST_PANELS.map((p) => (
            <CostCard key={p.alg} panel={p} rows={rows} />
          ))}
        </div>
      )}
      <p className="m-0 text-xs text-ink-soft">Quantum columns in gold. Grover grows with √N, BV stays at 1 query, QFT gates grow with n².</p>
    </>
  );
}

/** One game: pirate icon, names, and a small table. While loading, grey rows of the same size stand in for the numbers. */
function CostCard({ panel, rows }: { panel: CostPanel; rows: CostRow[] | null }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border-2 border-opt-line bg-opt p-3">
      <header className="flex items-center gap-3">
        <img src={GAME_ART[panel.alg]} alt="" className="size-10 flex-none object-contain" draggable={false} />
        <div className="min-w-0 leading-tight">
          <p className="m-0 text-xs text-ink-soft">{panel.algorithm}</p>
          <h3 className="m-0 font-display text-lg font-bold">{panel.game}</h3>
        </div>
      </header>
      <div className="overflow-hidden rounded-lg border-2 border-opt-line">
        <table className="w-full border-collapse text-right text-sm tabular-nums" aria-busy={!rows}>
          <thead className="bg-chip font-display text-xs leading-tight">
            <tr>
              <th className="px-2 py-2 text-left font-semibold">n</th>
              {panel.columns.map((c) => (
                <th key={c.label} className={`px-2 py-2 font-semibold ${c.quantum ? "text-gold-d" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-paper font-mono [&_td]:border-t [&_td]:border-rule [&_td]:px-2 [&_td]:py-2">
            {rows
              ? rows.map((r) => (
                  <tr key={r.n}>
                    <td className="text-left">{r.n}</td>
                    {panel.columns.map((c) => (
                      <td key={c.label} className={c.quantum ? "bg-gold-l/40 font-bold text-gold-d" : ""}>
                        {fmt(c.value(r))}
                      </td>
                    ))}
                  </tr>
                ))
              : COST_QUBITS.map((n) => (
                  <tr key={n}>
                    <td>
                      <Bone className="h-5 w-6" />
                    </td>
                    {panel.columns.map((c) => (
                      <td key={c.label} className={c.quantum ? "bg-gold-l/40" : ""}>
                        <Bone className="ml-auto h-5 w-12" />
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------- Saved results ----------

function ResultsTab() {
  const results = useResults((s) => s.results);
  const [game, setGame] = useState<GameId | "all">("all");
  const [match, setMatch] = useState<MatchType | "all">("all");

  // Newest first, filtered by game and match type.
  const shown = results.filter((r) => (game === "all" || r.game === game) && (match === "all" || r.match === match)).reverse();

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h2 className="m-0 text-xl font-bold">Your results</h2>
          <p className="m-0 text-ink-soft">Steps per competitor and quantum's success rate, ideal vs noisy.</p>
        </div>
        <label className="flex flex-col gap-0.5 text-xs font-semibold text-ink-soft">
          Game
          <select className={SELECT} value={game} onChange={(e) => setGame(e.target.value as GameId | "all")}>
            <option value="all">All games</option>
            {GAMES.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5 text-xs font-semibold text-ink-soft">
          Match
          <select className={SELECT} value={match} onChange={(e) => setMatch(e.target.value as MatchType | "all")}>
            <option value="all">All matches</option>
            {MATCH_TYPES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {results.length === 0 ? (
        <Empty>No results yet. Play a game to see your results here.</Empty>
      ) : shown.length === 0 ? (
        <Empty>No results for this game and match type yet.</Empty>
      ) : (
        <div className="max-h-[50dvh] overflow-auto rounded-xl border-2 border-opt-line">
          <table className={TABLE}>
            <thead className="sticky top-0 bg-chip font-display">
              <tr>
                {["Game", "Match", "Qubits", "Noise", "You", "Bot", "Quantum", "Success ideal", "Success noisy"].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className={BODY}>
              {shown.map((r) => (
                <tr key={r.at} className="hover:bg-opt">
                  <td>{label(GAMES, r.game)}</td>
                  <td>{label(MATCH_TYPES, r.match)}</td>
                  <td className="font-mono">{r.qubits}</td>
                  <td>{label(NOISE_PROFILES, r.noise)}</td>
                  <td className="font-mono">{r.steps.user ?? "-"}</td>
                  <td className="font-mono">{r.steps.bot ?? "-"}</td>
                  <td className="font-mono font-bold">{r.steps.quantum ?? "-"}</td>
                  <td className="font-mono">{r.successRate ? pct(r.successRate.ideal) : "-"}</td>
                  <td className="font-mono">{r.successRate?.noisy != null ? pct(r.successRate.noisy) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
