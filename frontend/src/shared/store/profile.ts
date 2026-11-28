// Player profile: XP, rank and results, saved in localStorage.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GameId, MatchType, NoiseProfile } from "../types";

export interface MatchResult {
  game: GameId;
  match: MatchType;
  qubits: number;
  noise: NoiseProfile;
  /** Steps or queries used by each competitor that took part. */
  steps: { user?: number; bot?: number; quantum?: number };
  won: boolean;
  at: number;
}

const RANKS = [
  { xp: 0, name: "Novice" },
  { xp: 100, name: "Apprentice" },
  { xp: 300, name: "Qubit Wrangler" },
  { xp: 700, name: "Quantum Adept" },
  { xp: 1500, name: "Quantum Master" },
];

export function rankFor(xp: number): string {
  return RANKS.reduce((name, rank) => (xp >= rank.xp ? rank.name : name), RANKS[0].name);
}

interface ProfileState {
  xp: number;
  results: MatchResult[];
  sound: boolean;
  addResult: (result: MatchResult, xp: number) => void;
  toggleSound: () => void;
  reset: () => void;
}

export const useProfile = create<ProfileState>()(
  persist(
    (set) => ({
      xp: 0,
      results: [],
      sound: true,
      addResult: (result, xp) => set((s) => ({ xp: s.xp + xp, results: [...s.results, result] })),
      toggleSound: () => set((s) => ({ sound: !s.sound })),
      reset: () => set({ xp: 0, results: [] }),
    }),
    { name: "quantum-playground-v1" },
  ),
);
