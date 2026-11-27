// Shared types used by every game.

export type GameId = "grover" | "bv" | "qft";

/** Who competes in a match. "bot" is the classical algorithm. */
export type MatchType = "user-quantum" | "bot-quantum" | "user-bot-quantum";

export type NoiseType = "none" | "bit-flip" | "phase-flip" | "depolarizing" | "readout";

export type NoiseStrength = 0.02 | 0.05 | 0.1;

export interface NoiseSettings {
  type: NoiseType;
  strength: NoiseStrength;
}

export interface GameSettings {
  match: MatchType;
  qubits: number;
  noise: NoiseSettings;
}

export const QUBITS = { min: 6, default: 7, max: 10 } as const;

export const NOISE_STRENGTHS: { value: NoiseStrength; label: string }[] = [
  { value: 0.02, label: "Low (2%)" },
  { value: 0.05, label: "Medium (5%)" },
  { value: 0.1, label: "High (10%)" },
];

export const NOISE_TYPES: { value: NoiseType; label: string }[] = [
  { value: "none", label: "None (ideal)" },
  { value: "bit-flip", label: "Bit flip (X)" },
  { value: "phase-flip", label: "Phase flip (Z)" },
  { value: "depolarizing", label: "Depolarizing (X, Y or Z)" },
  { value: "readout", label: "Readout error" },
];

export const MATCH_TYPES: { value: MatchType; label: string; description: string }[] = [
  { value: "user-quantum", label: "You vs Quantum", description: "Solve it yourself, then race the quantum algorithm." },
  { value: "bot-quantum", label: "Bot vs Quantum", description: "Watch the classical algorithm race the quantum one." },
  { value: "user-bot-quantum", label: "You vs Bot vs Quantum", description: "All three race at once." },
];

export const DEFAULT_SETTINGS: GameSettings = {
  match: "bot-quantum",
  qubits: QUBITS.default,
  noise: { type: "none", strength: 0.05 },
};
