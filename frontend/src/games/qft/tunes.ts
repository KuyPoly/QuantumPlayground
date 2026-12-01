// Melody Detective: built-in tunes and note names. A tune is a few notes (frequency bins k, 1 ≤ k < N/2).
// Note k sounds at k × 110 Hz and is named after the nearest piano key (1 = A2, 4 = A4, 12 = E6).
// The backend loads the tune into the qubits; here we only describe, draw and play the input wave.

export interface BuiltInTune {
  id: string;
  name: string;
  notes: number[];
}

/** Pitch of note 1 in Hz (A2). Note k sounds at k × BASE_HZ. */
export const BASE_HZ = 110;

/** Key names of notes 1 … 12: the harmonics of A2, snapped to the nearest piano key. */
export const NOTE_NAMES = ["", "A2", "A3", "E4", "A4", "C♯5", "E5", "G5", "A5", "B5", "C♯6", "D♯6", "E6"];

/** The notes that have keys, and that tunes and guesses use: 1 … 12. */
export const KEYS = NOTE_NAMES.map((_, k) => k).slice(1);

/** "A4" for note 4; notes without a key name show their pitch, e.g. "1430 Hz". */
export const noteName = (k: number) => NOTE_NAMES[k] ?? `${k * BASE_HZ} Hz`;

/** Several notes as key names, low to high: "A4, C♯5, E5". */
export const noteNames = (notes: number[]) => [...notes].sort((a, b) => a - b).map(noteName).join(", ");

/** Every note has a key name (1 … 12), so it can be guessed with the key buttons at any n = 7 … 10. */
export const TUNES: BuiltInTune[] = [
  { id: "hum", name: "Low hum", notes: [1] }, // A2
  { id: "whistle", name: "Whistle", notes: [8] }, // A5
  { id: "duet", name: "Duet", notes: [2, 3] }, // A3 + E4
  { id: "chord", name: "Chord", notes: [4, 5, 6] }, // A4 + C♯5 + E5: an A major chord
  { id: "bells", name: "Bells", notes: [8, 10, 12] }, // A5 + C♯6 + E6
];

/**
 * The tune's sound wave, N samples: sum of cos(2π·k·t/N) over its notes.
 * This is the classical input signal (what you would hear), not a quantum result.
 */
export function waveform(notes: number[], size: number): number[] {
  return Array.from({ length: size }, (_, t) => notes.reduce((sum, k) => sum + Math.cos((2 * Math.PI * k * t) / size), 0));
}

/**
 * Tuning fork test (classical, the player's own turn): how strongly note k matches the wave, 0 … 1.
 * Compares the wave with a pure note k at every one of the N samples, so one test costs N operations.
 */
export function resonance(notes: number[], k: number, size: number): number {
  const wave = waveform(notes, size);
  const dot = wave.reduce((sum, x, t) => sum + x * Math.cos((2 * Math.PI * k * t) / size), 0);
  return Math.min(1, Math.abs(dot) / (size / 2));
}

/** A measured frequency bin y and N − y are the same note (a real signal's spectrum is mirrored). */
export function fold(bin: number, size: number): number {
  const y = ((bin % size) + size) % size;
  return Math.min(y, size - y);
}
