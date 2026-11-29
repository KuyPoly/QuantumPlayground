// Send a game's operations to the backend and get the real Qiskit results back.
// Every game uses this. The frontend never computes quantum results itself.

import type { GameId, NoiseSettings } from "../types";
import { ApiError, api } from "./client";

// ---------- Request (same fields as RunRequest in backend/app/schemas.py) ----------

interface BaseRequest {
  n_qubits: number;
  ops: string[]; // the full list of operations so far, e.g. ["oracle", "diffuser"]
  noise: NoiseSettings;
  shots?: number; // backend default: 1024
  seed?: number; // optional, for repeatable results
}

export type GroverRequest = BaseRequest & { target: number };
export type BvRequest = BaseRequest & { secret: string };
/** A QFT tune: built-in notes, or 2^n voice samples (as an object or a plain array). */
export type QftRequest = BaseRequest & {
  tune: { notes: number[] } | { samples: number[] } | number[];
  classical_algorithm?: "dft" | "fft"; // which classical bot runs (backend default: dft)
};

/** Which request each game sends. */
export interface RequestFor {
  grover: GroverRequest;
  bv: BvRequest;
  qft: QftRequest;
}

// ---------- Response (same fields as RunResponse in backend/app/schemas.py) ----------

export interface RunResponse {
  steps: { op: string; probabilities: number[] }[]; // ideal probabilities after each operation
  final: {
    ideal: { probabilities: number[]; counts: Record<string, number> } | null; // null until measure
    noisy: { counts: Record<string, number> } | null; // null when noise is Ideal
  };
  success_rate: { ideal: number; noisy: number | null }; // correct shots ÷ shots
  answer: string | null; // the most common measured bitstring; null until measure
  classical: { answer: string; steps: number } | null; // the bot's result
  noise: { profile: string; channels: { type: string; level: string }[]; parameters: Record<string, unknown> };
  circuit: { depth: number; gate_counts: Record<string, number>; num_qubits: number; diagram: unknown };
  meta: Record<string, unknown>; // game facts for the maths panel
}

// ---------- Errors ----------

export const OFFLINE_MESSAGE = "Start the backend to play";

/** True when the backend isn't running (network error, or the Vite proxy's 502/503/504). */
export function isOffline(error: unknown): boolean {
  if (error instanceof TypeError) return true; // fetch failed: no server at all
  return error instanceof ApiError && [502, 503, 504].includes(error.status);
}

// ---------- Sending ----------

/** Only Custom sends channels; the backend rejects channels for the other profiles. */
export function toRequestNoise(noise: NoiseSettings): NoiseSettings {
  return noise.profile === "custom" ? noise : { profile: noise.profile, channels: [] };
}

/** Send one request to /api/<game>. Throws Error(OFFLINE_MESSAGE) if the backend is off. */
export async function runGame<G extends GameId>(game: G, body: RequestFor[G]): Promise<RunResponse> {
  try {
    return await api.post<RunResponse>(`/${game}`, { ...body, noise: toRequestNoise(body.noise) });
  } catch (error) {
    if (isOffline(error)) throw new Error(OFFLINE_MESSAGE);
    throw error; // a real backend error (e.g. 422 bad request): keep its message
  }
}

/**
 * A runner for one game that ignores out-of-date answers.
 * If the user clicks quickly, only the newest request's answer is used; older ones return null.
 */
export function createRunner<G extends GameId>(game: G) {
  let latest = 0;

  return async function run(body: RequestFor[G]): Promise<RunResponse | null> {
    const id = ++latest; // number this request
    try {
      const response = await runGame(game, body);
      return id === latest ? response : null; // a newer request started: ignore this answer
    } catch (error) {
      if (id !== latest) return null; // an old request failed: ignore it too
      throw error;
    }
  };
}