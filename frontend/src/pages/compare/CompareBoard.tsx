// Compare board: classical vs quantum cost, plus the player's own results.

import { useProfile } from "../../shared/store/profile";
import "./compare.css";

export default function CompareBoard() {
  const results = useProfile((s) => s.results);

  return (
    <section className="card">
      <h1>Compare</h1>
      <p>Classical vs quantum cost, and your own match results.</p>
      {results.length === 0 ? (
        <p className="muted">No results yet. Play a game to see your results here.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Game</th>
              <th>Match</th>
              <th>Qubits</th>
              <th>Noise</th>
              <th>You</th>
              <th>Bot</th>
              <th>Quantum</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.at}>
                <td>{r.game}</td>
                <td>{r.match}</td>
                <td>{r.qubits}</td>
                <td>{r.noise}</td>
                <td>{r.steps.user ?? "-"}</td>
                <td>{r.steps.bot ?? "-"}</td>
                <td>{r.steps.quantum ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
