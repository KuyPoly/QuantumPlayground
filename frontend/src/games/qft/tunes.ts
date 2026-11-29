// Melody Detective: built-in tunes. A tune is a few notes (frequency bins k, 1 ≤ k < N/2).
// The backend loads the tune into the qubits; here we only describe and draw the input wave.

export interface BuiltInTune {
  id: string;
  name: string;
  notes: number[];
}

/** All notes stay below 64, so every tune works from n = 7 (N = 128) up to n = 10. */
export const TUNES: BuiltInTune[] = [
  { id: "hum", name: "Low hum", notes: [3] },
  { id: "whistle", name: "Whistle", notes: [21] },
  { id: "duet", name: "Duet", notes: [5, 12] },
  { id: "chord", name: "Chord", notes: [4, 10, 20] },
  { id: "bells", name: "Bells", notes: [9, 27, 45] },
];

/**
 * The tune's sound wave, N samples: sum of cos(2π·k·t/N) over its notes.
 * This is the classical input signal (what you would hear), not a quantum result.
 */
export function waveform(notes: number[], size: number): number[] {
  return Array.from({ length: size }, (_, t) => notes.reduce((sum, k) => sum + Math.cos((2 * Math.PI * k * t) / size), 0));
}

/** A measured frequency bin y and N − y are the same note (a real signal's spectrum is mirrored). */
export function fold(bin: number, size: number): number {
  const y = ((bin % size) + size) % size;
  return Math.min(y, size - y);
}
