// Shared types used by every game.

export type GameId = "grover" | "bv" | "qft";

/** Who competes in a match. "bot" is the classical algorithm. */
export type MatchType = "user-quantum" | "bot-quantum" | "user-bot-quantum";

export type NoiseProfile = "ideal" | "low-noise" | "noisy" | "custom";
export type NoiseChannel = "bit-flip" | "phase-flip" | "depolarizing" | "readout";
export type NoiseLevel = "low" | "high";

/** Same shape the backend's resolve_noise(profile, channels, level) takes. */
export interface NoiseSettings {
  profile: NoiseProfile;
  channels: NoiseChannel[]; // only used when profile is "custom"
  level: NoiseLevel; // only used when profile is "custom"
}

export interface GameSettings {
  match: MatchType;
  qubits: number;
  noise: NoiseSettings;
}

export const QUBITS = { min: 7, default: 7, max: 10 } as const;

export const NOISE_PROFILES: { value: NoiseProfile; label: string }[] = [
  { value: "ideal", label: "Ideal simulator" },
  { value: "low-noise", label: "Low-noise device" },
  { value: "noisy", label: "Noisy device" },
  { value: "custom", label: "Custom" },
];

export const NOISE_CHANNELS: { value: NoiseChannel; label: string; description: string }[] = [
  { value: "bit-flip", label: "Bit flip (X)", description: "0 and 1 swap by mistake" },
  { value: "phase-flip", label: "Phase flip (Z)", description: "the sign flips, which breaks interference" },
  { value: "depolarizing", label: "Depolarizing", description: "random X, Y or Z error" },
  { value: "readout", label: "Readout", description: "the reading is wrong, the state is fine" },
];

export const NOISE_LEVELS: { value: NoiseLevel; label: string }[] = [
  { value: "low", label: "Low (0.1% / 1% / 1%)" },
  { value: "high", label: "High (1% / 5% / 5%)" },
];

export const MATCH_TYPES: { value: MatchType; label: string; description: string }[] = [
  { value: "user-quantum", label: "You vs Quantum", description: "Solve it yourself, then race the quantum algorithm." },
  { value: "bot-quantum", label: "Bot vs Quantum", description: "Watch the classical algorithm race the quantum one." },
  { value: "user-bot-quantum", label: "You vs Bot vs Quantum", description: "All three race at once." },
];

export const DEFAULT_SETTINGS: GameSettings = {
  match: "bot-quantum",
  qubits: QUBITS.default,
  noise: { profile: "ideal", channels: [], level: "low" },
};
