import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RunResponse } from "../../shared/api/run";
import { DEFAULT_SETTINGS } from "../../shared/types";
import { hintFor } from "./components/CoachCard";
import { canApply, correctOrder, foundNote, gatesSoFar, measuredBin, noteChance, probabilities, progress, useQft } from "./store";
import { TUNES, fold, waveform } from "./tunes";

// The backend isn't called: run() is a mock that answers with a response shaped like the real one.
const run = vi.hoisted(() => vi.fn());
vi.mock("../../shared/api/run", () => ({ createRunner: () => run }));

const N = 128;
let answerBin = 0;

function fakeResponse(body: { ops: string[]; tune: { notes: number[] } }): RunResponse {
  const note = body.tune.notes[0];
  const probs = Array.from({ length: N }, (_, i) => (i === note || i === N - note ? 0.5 : 0));
  const measured = body.ops.includes("measure");
  // Like the real /api/qft: a step per op (measure included), final/answer only after measure.
  return {
    steps: body.ops.map((op) => ({ op, probabilities: probs })),
    final: { ideal: measured ? { probabilities: probs, counts: {} } : null, noisy: null },
    success_rate: { ideal: 1, noisy: null },
    answer: measured ? answerBin.toString(2).padStart(7, "0") : null,
    classical: null,
    noise: { profile: "ideal", channels: [], parameters: {} },
    circuit: { depth: 0, gate_counts: {}, num_qubits: 7, diagram: null },
    meta: { n_layers: 7, max_ops: 9, gates_per_layer: [7, 6, 5, 4, 3, 2, 1], total_gates: 38 },
  };
}

const lastBody = () => run.mock.lastCall?.[0];
const flush = () => new Promise((r) => setTimeout(r, 0));
const q = () => useQft.getState();

beforeEach(() => {
  answerBin = 0;
  run.mockReset();
  run.mockImplementation(async (body) => fakeResponse(body));
  q().configure(DEFAULT_SETTINGS); // 7 qubits
});

describe("tunes", () => {
  it("every built-in tune fits every qubit count (1 ≤ k < N/2 at n = 7)", () => {
    for (const t of TUNES) for (const k of t.notes) expect(k >= 1 && k < 64).toBe(true);
  });

  it("fold maps a bin and its mirror to the same note", () => {
    expect(fold(5, N)).toBe(5);
    expect(fold(N - 5, N)).toBe(5);
  });

  it("waveform has N samples and starts at the number of notes", () => {
    const w = waveform([3, 9], N);
    expect(w).toHaveLength(N);
    expect(w[0]).toBeCloseTo(2);
  });
});

describe("QFT store", () => {
  it("a match picks a built-in tune and sends its notes with no ops", async () => {
    q().begin("match");
    expect(TUNES).toContain(q().tune);
    expect(lastBody()).toMatchObject({ n_qubits: 7, ops: [], tune: { notes: q().tune!.notes } });
    await flush();
    expect(q().response).not.toBeNull();
  });

  it("learn mode can change the tune only before the first move", async () => {
    q().begin("learn");
    await flush();
    q().pickTune("duet");
    await flush();
    expect(q().tune?.id).toBe("duet");
    q().apply("qft_layer");
    q().pickTune("bells"); // ignored: play has started
    expect(q().tune?.id).toBe("duet");
  });

  it("sends the whole op list on every change; undo and reset shorten it", async () => {
    q().begin("learn");
    await flush();
    q().apply("qft_layer");
    q().apply("qft_layer");
    expect(lastBody().ops).toEqual(["qft_layer", "qft_layer"]);
    q().undo();
    expect(lastBody().ops).toEqual(["qft_layer"]);
    q().reset();
    expect(lastBody().ops).toEqual([]);
  });

  it("buttons wait for the backend's first answer", () => {
    q().begin("match");
    q().apply("qft_layer");
    expect(q().ops).toEqual([]);
  });

  it("allows at most n layers, and nothing after measure", async () => {
    q().begin("learn");
    await flush();
    for (let i = 0; i < 7; i++) q().apply("qft_layer");
    expect(canApply(q(), "qft_layer")).toBe(false);
    expect(canApply(q(), "swap")).toBe(true);
    q().apply("measure");
    expect(canApply(q(), "swap")).toBe(false);
    expect(q().ops.filter((op) => op === "qft_layer")).toHaveLength(7);
  });

  it("a failed request rolls back to the last good op list", async () => {
    q().begin("learn");
    await flush();
    run.mockRejectedValueOnce(new Error("Start the backend to play"));
    q().apply("qft_layer");
    await flush();
    expect(q().ops).toEqual([]);
    expect(q().error).toBe("Start the backend to play");
  });

  it("tracks progress along layers → swap → measure", async () => {
    q().begin("learn");
    await flush();
    expect(progress(q())).toBe(0);
    q().apply("swap"); // swap before any layer: off the path
    expect(progress(q())).toBeNull();
    expect(correctOrder(3)).toEqual(["qft_layer", "qft_layer", "qft_layer", "swap", "measure"]);
  });

  it("reads probabilities, chance, gates and the measured note from the response", async () => {
    q().begin("learn"); // first tune: Low hum, note 3
    await flush();
    expect(probabilities(q())).toEqual([]); // starting state: no step yet
    q().apply("qft_layer");
    q().apply("qft_layer");
    q().apply("swap");
    await flush();
    expect(noteChance(q())).toBeCloseTo(1);
    expect(gatesSoFar(q())).toBe(7 + 6 + 3); // two layers + one swap of ⌊7/2⌋ gates

    answerBin = N - 3; // the mirror bin still counts as note 3
    q().apply("measure");
    await flush();
    expect(measuredBin(q())).toBe(N - 3);
    expect(foundNote(q())).toBe(true);
  });
});

describe("Coach hints", () => {
  const base = { mode: "learn" as const, n: 7, layers: 0, swaps: 0, progress: 0, chance: null, notes: [3], measuredNote: null, found: null };

  it("walks through layers, swap and measure", () => {
    expect(hintFor(base).title).toMatch(/Pick a tune/);
    expect(hintFor({ ...base, layers: 3, progress: 3 }).kicker).toBe("Layer 3 of 7");
    expect(hintFor({ ...base, layers: 7, progress: 7 }).title).toBe("Every layer is done");
    expect(hintFor({ ...base, layers: 7, swaps: 1, progress: 8 }).kicker).toBe("Step 3 · Measure");
  });

  it("explains wrong orders", () => {
    expect(hintFor({ ...base, layers: 2, swaps: 1, progress: null }).title).toBe("Swapped too early");
    expect(hintFor({ ...base, layers: 3, measuredNote: 20, found: false }).body).toMatch(/Only 3 of 7 layers/);
  });
});
