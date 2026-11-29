// Finished matches, kept in localStorage and listed on the Compare page.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MatchResult } from "../sim/match";
import type { GameId, MatchType, NoiseProfile } from "../types";

export interface SavedResult {
  game: GameId;
  match: MatchType;
  qubits: number;
  noise: NoiseProfile;
  /** Steps used by each competitor that took part. */
  steps: { user?: number; bot?: number; quantum?: number };
  /** Quantum's correct shots ÷ shots. Missing on results saved before it was added. */
  successRate?: { ideal: number; noisy: number | null };
  at: number;
}

interface ResultsState {
  results: SavedResult[];
  /** The game stores call this once, when the measured answer of a match arrives. */
  save: (result: MatchResult, noise: NoiseProfile) => void;
}

export const useResults = create<ResultsState>()(
  persist(
    (set) => ({
      results: [],
      save: (match, noise) => {
        const steps = Object.fromEntries(match.results.map((r) => [r.competitor, r.steps]));
        const saved = { game: match.game, match: match.match, qubits: match.qubits, noise, steps, successRate: match.successRate, at: Date.now() };
        set((s) => ({ results: [...s.results, saved] }));
      },
    }),
    // Same key as the old profile, so earlier results still show; partialize drops its old xp/sound fields.
    { name: "quantum-playground-v1", partialize: (s) => ({ results: s.results }) },
  ),
);
