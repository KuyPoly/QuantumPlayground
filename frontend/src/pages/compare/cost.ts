// Cost table for the Compare board: classical vs quantum steps for n = 7–10.
// Every number comes from the backend (the game's meta and its classical competitor), not from formulas here.

import { runGame } from "../../shared/api/run";
import { QUBITS, type NoiseSettings } from "../../shared/types";

export interface CostRow {
  n: number;
  N: number;
  grover: { classical: number; quantum: number }; // worst-case linear search vs optimal rounds
  bv: { classical: number; quantum: number }; // queries
  qft: { dft: number; fft: number; quantum: number }; // DFT/FFT steps vs gates in the full QFT
}

export const COST_QUBITS = Array.from({ length: QUBITS.max - QUBITS.min + 1 }, (_, i) => QUBITS.min + i);

const IDEAL: NoiseSettings = { profile: "ideal", channels: [] };

/** One row: empty op lists, so the backend only builds the starting state and returns meta + the classical result. */
export async function loadCost(n: number): Promise<CostRow> {
  const N = 2 ** n;
  const base = { n_qubits: n, ops: [], noise: IDEAL };
  const tune = { notes: [1] };
  const [grover, bv, dft, fft] = await Promise.all([
    runGame("grover", { ...base, target: N - 1 }), // last item: the worst case for linear search
    runGame("bv", { ...base, secret: "1".repeat(n) }),
    runGame("qft", { ...base, tune, classical_algorithm: "dft" }),
    runGame("qft", { ...base, tune, classical_algorithm: "fft" }),
  ]);
  return {
    n,
    N,
    grover: { classical: grover.classical?.steps ?? NaN, quantum: Number(grover.meta.optimal_rounds) },
    bv: { classical: bv.classical?.steps ?? NaN, quantum: Number(bv.meta.quantum_queries) },
    qft: { dft: dft.classical?.steps ?? NaN, fft: fft.classical?.steps ?? NaN, quantum: Number(dft.meta.total_gates) },
  };
}

export const loadCosts = () => Promise.all(COST_QUBITS.map(loadCost));
