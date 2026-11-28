// Compare board: classical vs quantum cost, plus the player's own results.

import { useResults } from "../../shared/store/results";
import Parrot from "../../shared/ui/Parrot";

const COLS = ["Game", "Match", "Qubits", "Noise", "You", "Bot", "Quantum"];

export default function CompareBoard() {
  const results = useResults((s) => s.results);

  return (
    <>
      <h1 className="sign mb-4 sm:mb-6">Compare</h1>
      <section className="card mx-auto w-full max-w-4xl gap-3 motion-safe:animate-rise" aria-label="Your results">
        <h2 className="m-0 text-xl font-bold">Your results</h2>
        <p className="m-0 text-ink-soft">Classical vs quantum cost, and your own match results.</p>
        {results.length === 0 ? (
          <div className="flex items-center justify-center gap-4 rounded-xl border-2 border-opt-line bg-opt px-6 py-6">
            <Parrot className="w-20" />
            <p className="m-0 max-w-xs font-display text-lg font-semibold">No results yet. Play a game to see your results here.</p>
          </div>
        ) : (
          <div className="max-h-[55dvh] overflow-auto rounded-xl border-2 border-opt-line">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-chip font-display">
                <tr>
                  {COLS.map((c) => (
                    <th key={c} className="px-3 py-2 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-paper [&_td]:border-t [&_td]:border-rule [&_td]:px-3 [&_td]:py-2">
                {results.map((r, i) => (
                  <tr key={r.at} className={i === results.length - 1 ? "bg-opt-on" : "hover:bg-opt"}>
                    <td>{r.game}</td>
                    <td>{r.match}</td>
                    <td>{r.qubits}</td>
                    <td>{r.noise}</td>
                    <td className="font-mono">{r.steps.user ?? "-"}</td>
                    <td className="font-mono">{r.steps.bot ?? "-"}</td>
                    <td className="font-mono font-bold">{r.steps.quantum ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
