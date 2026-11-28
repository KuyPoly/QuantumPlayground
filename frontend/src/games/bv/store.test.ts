import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RunResponse } from "../../shared/api/run";
import { DEFAULT_SETTINGS } from "../../shared/types";
import { canApply, matchResult, measuredCode, parity, probabilities, progress, queries, secretChance, useBv } from "./store";
import { toSaved } from "../../shared/store/profile";

// The backend isn't called: run() is a mock that answers with a response shaped like the real one.
const run = vi.hoisted(() => vi.fn());
vi.mock("../../shared/api/run", () => ({ createRunner: () => run }));

function fakeResponse(body: { ops: string[]; secret: string }): RunResponse {
  const hit = parseInt(body.secret, 2);
  const probs = (p: number) => Array.from({ length: 128 }, (_, i) => (i === hit ? p : (1 - p) / 127));
  const measured = body.ops.includes("measure");
  const steps = body.ops.filter((op) => op !== "measure").map((op, i) => ({ op, probabilities: probs(0.25 * (i + 1)) }));
  return {
    steps,
    final: { ideal: measured ? { probabilities: probs(0.75), counts: {} } : null!, noisy: null },
    success_rate: { ideal: measured ? 1 : 0, noisy: null },
    answer: measured ? body.secret : "",
    classical: measured ? { answer: body.secret, steps: body.secret.length } : null,
    noise: { profile: "ideal", channels: [], parameters: {} },
    circuit: { depth: 0, gate_counts: {}, num_qubits: 8, diagram: null },
    meta: { N: 128, correct_order: ["h_all", "oracle", "h_all", "measure"], max_ops: 10 },
  };
}

const lastBody = () => run.mock.lastCall?.[0];
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  run.mockReset();
  run.mockImplementation(async (body) => fakeResponse(body));
  useBv.getState().configure(DEFAULT_SETTINGS);
});

describe("BV store", () => {
  it("starts with a random 7-bit secret and asks for the starting state", async () => {
    useBv.getState().begin("match");
    expect(useBv.getState().secret).toMatch(/^[01]{7}$/);
    expect(lastBody().ops).toEqual([]);
    await flush();
    expect(useBv.getState().response).not.toBeNull();
  });

  it("learn mode can change the secret until play starts; a match can't", async () => {
    const g = useBv.getState();
    g.begin("learn");
    g.setSecret("1011001");
    g.setSecret("101"); // wrong length: ignored
    await flush();
    expect(useBv.getState().secret).toBe("1011001");
    g.apply("h_all");
    g.setSecret("0000001");
    expect(useBv.getState().secret).toBe("1011001");

    g.begin("match");
    const hidden = useBv.getState().secret;
    g.setSecret("0000001");
    expect(useBv.getState().secret).toBe(hidden);
  });

  it("sends the whole op list on every change; undo and reset shorten it", async () => {
    const g = useBv.getState();
    g.begin("match");
    await flush();
    g.apply("h_all");
    g.apply("oracle");
    expect(lastBody().ops).toEqual(["h_all", "oracle"]);
    g.undo();
    expect(lastBody().ops).toEqual(["h_all"]);
    g.reset();
    expect(lastBody().ops).toEqual([]);
  });

  it("buttons wait for the first answer, and nothing goes after measure", async () => {
    const g = useBv.getState();
    g.begin("match");
    g.apply("h_all"); // no response yet
    expect(useBv.getState().ops).toEqual([]);
    await flush();
    g.apply("measure");
    g.apply("oracle");
    expect(useBv.getState().ops).toEqual(["measure"]);
  });

  it("tracks progress along the correct order", () => {
    expect(progress({ ops: [] })).toBe(0);
    expect(progress({ ops: ["h_all", "oracle"] })).toBe(2);
    expect(progress({ ops: ["oracle"] })).toBeNull();
    expect(progress({ ops: ["h_all", "oracle", "h_all", "measure"] })).toBe(4);
  });

  it("stops at the backend's op limit, keeping room for measure", async () => {
    useBv.getState().begin("match");
    await flush();
    const s = { ...useBv.getState(), ops: Array(9).fill("h_all") };
    expect(canApply(s, "oracle")).toBe(false);
    expect(canApply(s, "measure")).toBe(true);
  });

  it("a failed click is undone and shows the error; Try again resends", async () => {
    const g = useBv.getState();
    g.begin("match");
    await flush();
    run.mockRejectedValueOnce(new Error("Start the backend to play"));
    g.apply("oracle");
    await flush();
    expect(useBv.getState().ops).toEqual([]);
    expect(useBv.getState().error).toBe("Start the backend to play");

    useBv.getState().retry();
    await flush();
    expect(useBv.getState().error).toBeNull();
  });

  it("reads probabilities mid-game from the last step, and the answer after measure", async () => {
    const g = useBv.getState();
    g.begin("learn");
    g.setSecret("1011001");
    await flush();
    expect(probabilities(useBv.getState())).toEqual([]); // no gates yet

    g.apply("h_all");
    g.apply("oracle");
    await flush();
    expect(secretChance(useBv.getState())).toBe(0.5); // second step
    expect(measuredCode(useBv.getState())).toBeNull();

    g.apply("measure");
    await flush();
    const s = useBv.getState();
    expect(queries(s)).toBe(1);
    expect(measuredCode(s)).toBe("1011001");
  });
});

describe("BV matches", () => {
  const play = (match: "user-quantum" | "bot-quantum" | "user-bot-quantum") => {
    useBv.getState().configure({ ...DEFAULT_SETTINGS, match });
    useBv.getState().begin("match");
  };

  it("the classical oracle answers s·x mod 2", () => {
    expect(parity("1011001", "1000000")).toBe(1); // one bit asked: that bit of the secret
    expect(parity("1011001", "0100000")).toBe(0);
    expect(parity("1011001", "1010000")).toBe(0); // two 1s picked → even
    expect(parity("1011001", "1111111")).toBe(0); // four 1s in the secret
  });

  it("You vs Quantum: you ask and guess, then quantum runs the textbook circuit", async () => {
    play("user-quantum");
    await flush();
    const g = useBv.getState();
    g.apply("h_all"); // the circuit isn't yours in this match
    expect(useBv.getState().ops).toEqual([]);

    const secret = useBv.getState().secret!;
    g.ask("1000000");
    g.ask("12"); // malformed: ignored
    expect(useBv.getState().questions).toEqual([{ query: "1000000", answer: Number(secret[0]) }]);

    g.submitGuess(secret);
    g.ask("0100000"); // too late
    expect(lastBody().ops).toEqual(["h_all", "oracle", "h_all", "measure"]);
    await flush();

    const result = matchResult(useBv.getState())!;
    expect(result.results).toEqual([
      { competitor: "user", steps: 1, correct: true },
      { competitor: "quantum", steps: 1, correct: true },
    ]);
    expect(result.winner).toBe("quantum"); // tie on steps → quantum
    expect(toSaved(result, useBv.getState().settings!, true)).toMatchObject({ saved: { steps: { user: 1, quantum: 1 }, won: false }, xp: 10 });
  });

  it("a wrong guess loses even with fewer questions", async () => {
    play("user-quantum");
    await flush();
    const secret = useBv.getState().secret!;
    useBv.getState().submitGuess(secret.replace(/./, (b) => (b === "1" ? "0" : "1")));
    await flush();
    const result = matchResult(useBv.getState())!;
    expect(result.results[0]).toEqual({ competitor: "user", steps: 0, correct: false });
    expect(result.winner).toBe("quantum");
  });

  it("Bot vs Quantum: you drive the circuit, the bot comes from the backend", async () => {
    play("bot-quantum");
    await flush();
    const g = useBv.getState();
    g.ask("1000000"); // no questions in this match
    expect(useBv.getState().questions).toEqual([]);
    expect(matchResult(useBv.getState())).toBeNull(); // not finished

    for (const op of ["h_all", "oracle", "h_all", "measure"] as const) {
      g.apply(op);
      await flush();
    }
    const result = matchResult(useBv.getState())!;
    expect(result.results).toEqual([
      { competitor: "bot", steps: 7, correct: true },
      { competitor: "quantum", steps: 1, correct: true },
    ]);
    expect(result.winner).toBe("quantum");

    // your circuit won, so it counts as your win
    const { saved, xp } = toSaved(result, useBv.getState().settings!, false);
    expect(saved).toMatchObject({ game: "bv", match: "bot-quantum", steps: { bot: 7, quantum: 1 }, won: true });
    expect(xp).toBe(50);
  });

  it("You vs Bot vs Quantum: you go first, then both are revealed", async () => {
    play("user-bot-quantum");
    await flush();
    useBv.getState().submitGuess(useBv.getState().secret!);
    await flush();
    expect(matchResult(useBv.getState())!.results.map((r) => r.competitor)).toEqual(["user", "bot", "quantum"]);
  });

  it("learn mode never produces a match result", async () => {
    useBv.getState().begin("learn");
    await flush();
    for (const op of ["h_all", "oracle", "h_all", "measure"] as const) {
      useBv.getState().apply(op);
      await flush();
    }
    expect(matchResult(useBv.getState())).toBeNull();
  });
});
