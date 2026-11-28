import { describe, expect, it } from "vitest";
import type { RunResponse } from "../api/run";
import { buildMatchResult, competitorsFor, decideWinner, type CompetitorResult } from "./match";

// Short way to write one result
const r = (competitor: CompetitorResult["competitor"], steps: number, correct = true): CompetitorResult => ({
  competitor,
  steps,
  correct,
});

describe("competitorsFor", () => {
  it("lists who plays in each match type", () => {
    expect(competitorsFor("user-quantum")).toEqual(["user", "quantum"]);
    expect(competitorsFor("bot-quantum")).toEqual(["bot", "quantum"]);
    expect(competitorsFor("user-bot-quantum")).toEqual(["user", "bot", "quantum"]);
  });
});

describe("decideWinner", () => {
  it("fewest steps among the correct ones wins", () => {
    expect(decideWinner([r("user", 20), r("bot", 64), r("quantum", 8)])).toBe("quantum");
    expect(decideWinner([r("user", 5), r("quantum", 8)])).toBe("user");
  });

  it("a wrong answer can't win, even with fewer steps", () => {
    expect(decideWinner([r("user", 2, false), r("quantum", 8)])).toBe("quantum");
  });

  it("tie goes to quantum", () => {
    expect(decideWinner([r("user", 8), r("bot", 8), r("quantum", 8)])).toBe("quantum");
  });

  it("user beats bot on a tie without quantum", () => {
    expect(decideWinner([r("user", 8), r("bot", 8), r("quantum", 3, false)])).toBe("user");
  });

  it("nobody correct means no winner", () => {
    expect(decideWinner([r("user", 3, false), r("quantum", 8, false)])).toBeNull();
  });
});

describe("buildMatchResult", () => {
  // A fake backend response: Grover, 3 oracle calls, noisy success 40%, bot checked 64 chests
  const response = {
    steps: [{ op: "oracle" }, { op: "diffuser" }, { op: "oracle" }, { op: "diffuser" }, { op: "oracle" }],
    success_rate: { ideal: 0.95, noisy: 0.4 },
    classical: { answer: "0101010", steps: 64 },
    circuit: { gate_counts: {} },
    noise: { profile: "noisy", channels: [{ type: "depolarizing", level: "high" }], parameters: {} },
  } as unknown as RunResponse;

  it("bot vs quantum: noise makes quantum wrong, so the bot wins", () => {
    const result = buildMatchResult({ game: "grover", match: "bot-quantum", qubits: 7, response });
    expect(result.results).toEqual([r("bot", 64), r("quantum", 3, false)]);
    expect(result.winner).toBe("bot");
  });

it("you vs bot vs quantum: includes the user's own result", () => {
    const result = buildMatchResult({
      game: "grover",
      match: "user-bot-quantum",
      qubits: 7,
      response,
      user: { steps: 30, correct: true },
    });
    expect(result.results.map((x) => x.competitor)).toEqual(["user", "bot", "quantum"]);
    expect(result.winner).toBe("user"); // 30 < 64, and quantum was wrong
  });

  it("keeps the noise info for the result screen", () => {
    const result = buildMatchResult({ game: "grover", match: "bot-quantum", qubits: 7, response });
    expect(result.noise.profile).toBe("noisy");
  });
});
