// Match logic: who plays in each match type, and who wins.
// No quantum maths here: the quantum and bot results come from the backend (run.ts).

import type { RunResponse } from "../api/run";
import type { GameId, MatchType } from "../types";

export type Competitor = "user" | "bot" | "quantum";

/** One competitor's result: how many steps it used and whether its answer was right. */
export interface CompetitorResult {
  competitor: Competitor;
  steps: number;
  correct: boolean;
}

/** Everything the result screen (D-4) and the saved results (Compare page) need about one finished match. */
export interface MatchResult {
  game: GameId;
  match: MatchType;
  qubits: number;
  results: CompetitorResult[];
  winner: Competitor | null; // null = nobody was correct
  successRate: { ideal: number; noisy: number | null }; // quantum's correct shots ÷ shots
  noise: RunResponse["noise"]; // for noise that the backend used: profile, channels, rates
}

// ---------- 1. Who plays ----------

/** Which competitors take part in each match type. */
export function competitorsFor(match: MatchType): Competitor[] {
  if (match === "user-quantum") return ["user", "quantum"];
  if (match === "bot-quantum") return ["bot", "quantum"];
  return ["user", "bot", "quantum"];
}

// ---------- 2. Who wins ----------

/** On a tie, the earlier one in this list wins: quantum first (the rule), then the user. */
const TIE_ORDER: Competitor[] = ["quantum", "user", "bot"];

/**
 * Fewest steps among the correct competitors wins.
 * Tie → quantum. Nobody correct → null.
 */
export function decideWinner(results: CompetitorResult[]): Competitor | null {
  const correct = results.filter((r) => r.correct);
  if (correct.length === 0) return null;

  const fewest = Math.min(...correct.map((r) => r.steps));
  const tied = correct.filter((r) => r.steps === fewest).map((r) => r.competitor);

  return TIE_ORDER.find((c) => tied.includes(c)) ?? null;
}

// ---------- 3. Quantum's steps and correctness, from the backend response ----------

/** Quantum steps: oracle calls (Grover, BV) or gates in the circuit (QFT). */
export function quantumSteps(game: GameId, response: RunResponse): number {
  if (game === "qft") {
    return Object.values(response.circuit.gate_counts).reduce((sum, count) => sum + count, 0);
  }
  return response.steps.filter((s) => s.op === "oracle").length;
}

/**
 * Quantum counts as correct when its measurement is right more often than not:
 * success rate ≥ 50%, using the noisy rate when noise is on.
 */
export function quantumCorrect(response: RunResponse): boolean {
  const rate = response.success_rate.noisy ?? response.success_rate.ideal;
  return rate >= 0.5;
}

// ---------- 4. Build the whole match result ----------

interface BuildInput {
  game: GameId;
  match: MatchType;
  qubits: number;
  response: RunResponse; // the backend's answer after the final Measure
  user?: { steps: number; correct: boolean }; // counted by the game page; only when the user plays
}

/** Combine the user's own result with the backend's quantum + bot results, then pick the winner. */
export function buildMatchResult({ game, match, qubits, response, user }: BuildInput): MatchResult {
  const results: CompetitorResult[] = [];

  for (const competitor of competitorsFor(match)) {
    if (competitor === "user") {
      results.push({ competitor, steps: user?.steps ?? 0, correct: user?.correct ?? false });
    } else if (competitor === "bot") {
      // The bot is an exact classical algorithm: always correct, steps from the backend.
      results.push({ competitor, steps: response.classical?.steps ?? 0, correct: response.classical !== null });
    } else {
      results.push({ competitor, steps: quantumSteps(game, response), correct: quantumCorrect(response) });
    }
  }

  return { game, match, qubits, results, winner: decideWinner(results), successRate: response.success_rate, noise: response.noise };
}