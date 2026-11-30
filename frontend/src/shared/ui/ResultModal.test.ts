import { describe, expect, it } from "vitest";
import type { CompetitorResult, MatchResult } from "../sim/match";
import { headline, channelLine } from "./ResultModal";

// Build a MatchResult quickly for each test
function make(results: CompetitorResult[], winner: MatchResult["winner"]): MatchResult {
  return { game: "grover", match: "user-bot-quantum", qubits: 7, results, winner, successRate: { ideal: 0.99, noisy: null }, noise: { profile: "ideal", channels: [], parameters: {} } };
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
    expect(h.title).toBe("You win!");
  });

});

describe("channelLine", () => {
  it("gate channels show 1- and 2-qubit rates", () => {
    const line = channelLine("bit-flip", "high", { p1: 0.01, p2: 0.05, readout: 0.05 });
    expect(line.name).toBe("Bit flip (X), high");
    expect(line.what).toContain("swap");
    expect(line.where).toBe("1.0% per 1-qubit gate, 5.0% per 2-qubit gate");
  });

  it("readout shows the measurement rate only", () => {
    expect(channelLine("readout", "low", { p1: 0.001, p2: 0.01, readout: 0.01 }).where).toBe("1.0% per measurement");
  });

  it("no rates → no rate line", () => {
    expect(channelLine("depolarizing", "low").where).toBe("");
  });

  it("IBM level gets a readable name and shows its tiny real rates", () => {
    const line = channelLine("depolarizing", "ibm", { p1: 0.00024, p2: 0.0077, readout: 0.02 });
    expect(line.name).toBe("Depolarizing, IBM Brisbane rates");
    expect(line.where).toBe("0.02% per 1-qubit gate, 0.8% per 2-qubit gate");
  });
});