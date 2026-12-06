import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RunResponse } from "../../shared/api/run";
import { DEFAULT_SETTINGS } from "../../shared/types";
import { fitGrid } from "./components/Board";
import { useResults } from "../../shared/store/results";
import { hintFor } from "./components/CoachCard";
import { qiskitCode } from "./components/CircuitCard";
import { botChests, canApply, matchResult, measuredChest, quantumTurn, roundChances, targetChance, useGrover } from "./store";

// The backend isn't called: run() is a mock that answers with a response shaped like the real one.
const run = vi.hoisted(() => vi.fn());
vi.mock("../../shared/api/run", () => ({ createRunner: () => run }));
// The hidden answer normally comes from the backend's H + measure circuit; here any number in range.
vi.mock("../../shared/api/random", () => ({ quantumRandomInt: async (max: number) => Math.floor(Math.random() * max) }));

function fakeResponse(body: { ops: string[]; target: number }): RunResponse {
  const probs = (p: number) => Array.from({ length: 128 }, (_, i) => (i === body.target ? p : (1 - p) / 127));
  const measured = body.ops.includes("measure");
  // Like the real executor: measure adds no step, and final/answer stay null until measure.
  const steps = body.ops.filter((op) => op !== "measure").map((op, i) => ({ op, probabilities: probs(0.1 * (i + 1)) }));
  return {
    steps,
    final: { ideal: measured ? { probabilities: steps.at(-1)?.probabilities ?? probs(1 / 128), counts: {} } : null, noisy: null },
    success_rate: { ideal: 0.5, noisy: null }, // only read after measure
    answer: measured ? body.target.toString(2).padStart(7, "0") : null,
    classical: { answer: body.target.toString(2).padStart(7, "0"), steps: body.target + 1 }, // linear search
    noise: { profile: "ideal", channels: [], parameters: {} },
    circuit: { depth: 0, gate_counts: {}, num_qubits: 7, diagram: null },
    meta: { N: 128, theta: 0.0885, optimal_rounds: 8, max_ops: 48 },
  };
}

const lastOps = () => run.mock.lastCall?.[0].ops;
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  run.mockReset();
  run.mockImplementation(async (body) => fakeResponse(body));
  useGrover.getState().configure(DEFAULT_SETTINGS);
  useResults.setState({ results: [] });
});

describe("Grover store", () => {
  it("a match picks a hidden target in range and asks for the starting state", async () => {
    await useGrover.getState().begin("match");
    const { target } = useGrover.getState();
    expect(target).toBeGreaterThanOrEqual(0);
    expect(target).toBeLessThan(128);
    expect(lastOps()).toEqual([]);
    await flush();
    expect(useGrover.getState().response).not.toBeNull();
  });

  it("learn mode waits for the player to pick, then locks the target once play starts", async () => {
    const g = useGrover.getState();
    g.begin("learn");
    expect(useGrover.getState().target).toBeNull();
    expect(run).not.toHaveBeenCalled();

    g.pickTarget(37);
    await flush();
    g.apply("oracle");
    g.pickTarget(5); // ignored: play has started
    expect(useGrover.getState().target).toBe(37);
  });

  it("sends the whole op list on every change; undo and reset shorten it", async () => {
    const g = useGrover.getState();
    await g.begin("match");
    await flush();
    g.apply("oracle");
    g.apply("diffuser");
    expect(lastOps()).toEqual(["oracle", "diffuser"]);
    g.undo();
    expect(lastOps()).toEqual(["oracle"]);
    g.reset();
    expect(lastOps()).toEqual([]);
  });

  it("buttons wait for the backend's first answer", async () => {
    run.mockImplementation(() => new Promise(() => {})); // the backend never answers
    await useGrover.getState().begin("match");
    useGrover.getState().apply("oracle"); // no response yet
    expect(useGrover.getState().ops).toEqual([]);
  });

  it("allows nothing after measure", async () => {
    const g = useGrover.getState();
    await g.begin("match");
    await flush();
    g.apply("measure");
    g.apply("oracle");
    expect(useGrover.getState().ops).toEqual(["measure"]);
  });

  it("stops at the backend's op limit, keeping room for measure", async () => {
    await useGrover.getState().begin("match");
    await flush();
    const s = { ...useGrover.getState(), ops: Array(47).fill("oracle") };
    expect(canApply(s, "diffuser")).toBe(false);
    expect(canApply(s, "measure")).toBe(true);
  });

  it("shows the backend error message", async () => {
    run.mockRejectedValueOnce(new Error("Start the backend to play"));
    await useGrover.getState().begin("match");
    await flush();
    expect(useGrover.getState().error).toBe("Start the backend to play");
  });

  it("a failed click is undone, and Try again resends", async () => {
    const g = useGrover.getState();
    await g.begin("match");
    await flush();
    run.mockRejectedValueOnce(new Error("Start the backend to play"));
    g.apply("oracle");
    await flush();
    expect(useGrover.getState().ops).toEqual([]); // back to the last real result

    useGrover.getState().retry();
    await flush();
    expect(useGrover.getState().error).toBeNull();
    expect(lastOps()).toEqual([]);
  });

  it("shows the starting state before any op and the last step mid-game", async () => {
    const g = useGrover.getState();
    g.begin("learn");
    g.pickTarget(37);
    await flush();
    expect(targetChance(useGrover.getState())).toBeCloseTo(1 / 128); // no steps yet: uniform from meta.N
    g.apply("oracle");
    await flush();
    expect(targetChance(useGrover.getState())).toBe(0.1); // final.ideal is null before measure
    expect(measuredChest(useGrover.getState())).toBeNull();
  });

  it("reads chances and the measured chest from the response", async () => {
    const g = useGrover.getState();
    g.begin("learn");
    g.pickTarget(37);
    await flush();
    g.apply("oracle");
    g.apply("diffuser");
    g.apply("measure");
    await flush();
    const s = useGrover.getState();
    expect(targetChance(s)).toBe(0.2); // the last step's probabilities (the diffuser)
    expect(roundChances(s)).toEqual([0.2]); // only after the diffuser step
    expect(measuredChest(s)).toBe(37);
    expect(useResults.getState().results).toEqual([]); // learn mode is not a match: nothing saved
  });
});

describe("Grover matches", () => {
  const startMatch = async (match: "user-quantum" | "bot-quantum" | "user-bot-quantum") => {
    useGrover.getState().configure({ ...DEFAULT_SETTINGS, match });
    await useGrover.getState().begin("match");
    await flush(); // the first response brings meta.optimal_rounds
    return useGrover.getState().target!;
  };

  it("You vs Quantum: the player opens chests, then quantum runs the best circuit", async () => {
    const target = await startMatch("user-quantum");
    const wrong = (target + 1) % 128;
    const g = useGrover.getState();
    g.apply("oracle"); // the circuit is quantum's, not the player's
    expect(useGrover.getState().ops).toEqual([]);

    g.open(wrong);
    g.open(wrong); // the same chest twice counts once
    expect(useGrover.getState().opened).toEqual([wrong]);
    expect(lastOps()).toEqual([]); // no quantum run yet

    g.open(target);
    expect(useGrover.getState().ops).toEqual(quantumTurn(8));
    g.open((target + 2) % 128); // the search is over
    expect(useGrover.getState().opened).toEqual([wrong, target]);
    g.undo(); // quantum's circuit can't be edited
    expect(useGrover.getState().ops).toEqual(quantumTurn(8));

    await flush();
    const result = matchResult(useGrover.getState())!;
    expect(result.results).toEqual([
      { competitor: "user", steps: 2, correct: true },
      { competitor: "quantum", steps: 8, correct: true },
    ]);
    expect(result.winner).toBe("user"); // 2 chests beat 8 oracle calls
    // Saved once, when the measured answer arrived.
    expect(useResults.getState().results).toMatchObject([{ game: "grover", match: "user-quantum", qubits: 7, noise: "ideal", steps: { user: 2, quantum: 8 } }]);
  });

  it("Bot vs Quantum: the player drives the circuit and the bot's steps come from the backend", async () => {
    const target = await startMatch("bot-quantum");
    useGrover.getState().open(0); // no chest opening here
    expect(useGrover.getState().opened).toEqual([]);
    for (const op of quantumTurn(8)) useGrover.getState().apply(op);
    expect(matchResult(useGrover.getState())).toBeNull(); // not measured yet in the store's last response
    await flush();
    const result = matchResult(useGrover.getState())!;
    expect(result.results).toEqual([
      { competitor: "bot", steps: target + 1, correct: true },
      { competitor: "quantum", steps: 8, correct: true },
    ]);
  });

  it("You vs Quantum: giving up loses and starts quantum's turn", async () => {
    const target = await startMatch("user-quantum");
    const g = useGrover.getState();
    g.open((target + 1) % 128);
    g.giveUp();
    expect(useGrover.getState().ops).toEqual(quantumTurn(8));
    g.open(target); // the search is over
    expect(useGrover.getState().opened).toHaveLength(1);
    await flush();
    const result = matchResult(useGrover.getState())!;
    expect(result.results[0]).toEqual({ competitor: "user", steps: 1, correct: false });
    expect(result.winner).toBe("quantum");
  });

  it("skip runs the best circuit and measures; not while the player opens chests", async () => {
    await startMatch("bot-quantum");
    useGrover.getState().apply("oracle");
    await flush();
    useGrover.getState().skip();
    expect(useGrover.getState().ops).toEqual(quantumTurn(8));

    await startMatch("user-quantum");
    useGrover.getState().skip();
    expect(useGrover.getState().ops).toEqual([]);
  });

  // The target is random, so these tests fix it; quantum's run then sends the fixed target to the backend.
  const startThreeWay = async (target: number) => {
    await startMatch("user-bot-quantum");
    useGrover.setState({ target });
  };

  it("You vs Bot vs Quantum: the bot opens the next chest after each miss; you find it first", async () => {
    await startThreeWay(50);
    const g = useGrover.getState();
    g.open(3);
    expect(botChests(useGrover.getState())).toEqual([0]);
    g.open(0); // the bot already opened it
    expect(useGrover.getState().opened).toEqual([3]);
    g.open(50);
    expect(botChests(useGrover.getState())).toEqual([0]); // no bot turn after the treasure
    expect(useGrover.getState().ops).toEqual(quantumTurn(8));

    await flush();
    const result = matchResult(useGrover.getState())!;
    expect(result.results).toEqual([
      { competitor: "user", steps: 2, correct: true },
      { competitor: "bot", steps: 51, correct: true }, // the backend's linear search
      { competitor: "quantum", steps: 8, correct: true },
    ]);
    expect(result.winner).toBe("user");
  });

  it("You vs Bot vs Quantum: the bot finds it first and the search ends", async () => {
    await startThreeWay(1);
    const g = useGrover.getState();
    g.open(5);
    expect(useGrover.getState().ops).toEqual([]);
    g.open(6); // the bot replies with chest 1: the treasure
    expect(botChests(useGrover.getState())).toEqual([0, 1]);
    expect(useGrover.getState().ops).toEqual(quantumTurn(8));
    g.open(7); // the search is over
    expect(useGrover.getState().opened).toEqual([5, 6]);

    await flush();
    const result = matchResult(useGrover.getState())!;
    expect(result.results).toEqual([
      { competitor: "user", steps: 2, correct: false },
      { competitor: "bot", steps: 2, correct: true },
      { competitor: "quantum", steps: 8, correct: true },
    ]);
    expect(result.winner).toBe("bot");
  });

  it("quantum's turn is optimal rounds of Oracle · Diffuser, then Measure", () => {
    expect(quantumTurn(2)).toEqual(["oracle", "diffuser", "oracle", "diffuser", "measure"]);
  });
});

describe("Grover view helpers", () => {
  it("fits the chest grid to the panel shape", () => {
    expect(fitGrid(128, 500, 500).cols).toBe(8); // square box: 8 × 16 (chests are wider than tall)
    expect(fitGrid(128, 1400, 430).cols).toBe(16); // wide panel: 16 × 8
    expect(fitGrid(1024, 1400, 430).cols).toBe(64); // 10 qubits: 64 × 16
    for (const size of [128, 256, 512, 1024]) expect(size % fitGrid(size, 1400, 430).cols).toBe(0); // every row full
    expect(fitGrid(128, 0, 0).pitch).toBe(0); // not measured yet
  });

  it("Qiskit code has one call per op and hides the target until it is revealed", () => {
    const hidden = qiskitCode(7, ["oracle", "diffuser", "measure"], null);
    expect(hidden).toContain("oracle(qc)\ndiffuser(qc)\nqc.measure_all()");
    expect(hidden).toContain("target = ...");
    expect(hidden).not.toMatch(/target = 0b/);
    expect(qiskitCode(7, [], 45)).toContain("target = 0b0101101  # chest 45");
  });

  it("coach spots too few, best and too many rounds, and doesn't judge without the backend", () => {
    const base = { mode: "learn" as const, picked: true, lastOp: "diffuser", optimal: 8, chance: 0.5, measured: null, target: 3, size: 128 };
    expect(hintFor({ ...base, rounds: 3 }).kicker).toBe("Round 3 of 8");
    expect(hintFor({ ...base, rounds: 8 }).kicker).toContain("best stop");
    expect(hintFor({ ...base, rounds: 10 }).kicker).toContain("overshoot");
    expect(hintFor({ ...base, rounds: 1, optimal: null }).kicker).toBe("Round 1");
    expect(hintFor({ ...base, rounds: 8, measured: 3, bot: 4 }).body).toContain("The classical bot opened 4 chests; you used 8 oracle calls.");
  });
});
