import { describe, expect, it } from "vitest";
import type { CompetitorResult, MatchResult } from "../sim/match";
import { headline } from "./ResultModal";

// Build a MatchResult quickly for each test
function make(results: CompetitorResult[], winner: MatchResult["winner"]): MatchResult {
  return { game: "grover", match: "user-bot-quantum", qubits: 7, results, winner, successRate: { ideal: 0.99, noisy: null } };
}

describe("headline", () => {
  it("normal quantum win", () => {
    const h = headline(make([{ competitor: "bot", steps: 64, correct: true }, { competitor: "quantum", steps: 8, correct: true }], "quantum"));
    expect(h.title).toBe("Quantum wins!");
    expect(h.reason).toContain("Fewest steps");
  });

  it("bot wins because noise made quantum wrong", () => {
    const h = headline(make([{ competitor: "bot", steps: 64, correct: true }, { competitor: "quantum", steps: 3, correct: false }], "bot"));
    expect(h.title).toBe("Classical bot wins!");
    expect(h.reason).toContain("under 50%");
  });

  it("tie goes to quantum", () => {
    const h = headline(make([{ competitor: "user", steps: 8, correct: true }, { competitor: "quantum", steps: 8, correct: true }], "quantum"));
    expect(h.reason).toContain("tie");
  });

  it("nobody correct", () => {
    const h = headline(make([{ competitor: "user", steps: 3, correct: false }, { competitor: "quantum", steps: 8, correct: false }], null));
    expect(h.title).toBe("Nobody found the answer");
  });

  it("user win", () => {
    const h = headline(make([{ competitor: "user", steps: 5, correct: true }, { competitor: "quantum", steps: 8, correct: true }], "user"));
    expect(h.title).toBe("You win! 🎉");
  });
});