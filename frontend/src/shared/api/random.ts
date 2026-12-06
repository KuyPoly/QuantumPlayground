// Random numbers for the hidden answers (Grover treasure, QFT tune), from the backend's H + measure circuit.

import { createRng, randomInt } from "../sim/rng";
import { api } from "./client";

const fallback = createRng();

/** Random whole number in [0, max) from the quantum circuit; uses the seeded generator if the backend can't be reached. */
export async function quantumRandomInt(max: number): Promise<number> {
  try {
    return (await api.get<{ value: number }>(`/random?max_value=${max}`)).value;
  } catch {
    return randomInt(fallback, max);
  }
}
