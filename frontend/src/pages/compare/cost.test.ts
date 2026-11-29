import { describe, expect, it, vi } from "vitest";
import { COST_QUBITS, loadCost } from "./cost";

// runGame is mocked: each game answers with the fields the cost table reads.
const runGame = vi.hoisted(() => vi.fn());
vi.mock("../../shared/api/run", () => ({ runGame }));

runGame.mockImplementation(async (game: string, body: { n_qubits: number; classical_algorithm?: string }) => {
  const n = body.n_qubits;
  const N = 2 ** n;
  if (game === "grover") return { classical: { steps: N }, meta: { optimal_rounds: 8 } };
  if (game === "bv") return { classical: { steps: n }, meta: { quantum_queries: 1 } };
  return { classical: { steps: body.classical_algorithm === "fft" ? N * n : N * N }, meta: { total_gates: 31 } };
});

describe("cost table", () => {
  it("covers n = 7 to 10", () => {
    expect(COST_QUBITS).toEqual([7, 8, 9, 10]);
  });

  it("builds a row from the backend's classical results and meta", async () => {
    expect(await loadCost(7)).toEqual({
      n: 7,
      N: 128,
      grover: { classical: 128, quantum: 8 },
      bv: { classical: 7, quantum: 1 },
      qft: { dft: 128 * 128, fft: 128 * 7, quantum: 31 },
    });
  });

  it("asks for the worst case and both classical Fourier algorithms, with no noise", async () => {
    runGame.mockClear();
    await loadCost(8);
    const calls = runGame.mock.calls;
    expect(calls.find(([g]) => g === "grover")![1]).toMatchObject({ target: 255, ops: [], noise: { profile: "ideal" } });
    expect(calls.find(([g]) => g === "bv")![1]).toMatchObject({ secret: "11111111" });
    expect(calls.filter(([g]) => g === "qft").map(([, b]) => b.classical_algorithm)).toEqual(["dft", "fft"]);
  });
});
