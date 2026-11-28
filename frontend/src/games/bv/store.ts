// Bernstein-Vazirani game state (zustand). Every change sends the whole op list to the backend;
// the frontend never computes probabilities itself (requirements R1).

import { create } from "zustand";
import { createRunner, type RunResponse } from "../../shared/api/run";
import { createRng, randomInt } from "../../shared/sim/rng";
import type { GameSettings } from "../../shared/types";

export type BvOp = "h_all" | "oracle" | "measure";
/** learn: the player sees and can change the secret · match: the secret is hidden until the end. */
export type Mode = "learn" | "match";

interface BvState {
  settings: GameSettings | null;
  mode: Mode | null;
  /** Written like Qiskit prints results: qubit 0 is the last character. */
  secret: string | null;
  ops: BvOp[];
  /** The op list the current response belongs to; a failed request rolls `ops` back to it. */
  okOps: BvOp[];
  response: RunResponse | null;
  loading: boolean;
  error: string | null;

  configure: (settings: GameSettings) => void;
  /** Intro button chosen: start with a random secret. */
  begin: (mode: Mode) => void;
  /** Learn mode only, before the first move. */
  setSecret: (secret: string) => void;
  apply: (op: BvOp) => void;
  undo: () => void;
  reset: () => void;
  retry: () => void;
  leave: () => void;
}

const run = createRunner("bv");
const rng = createRng();
const IDLE = { mode: null, secret: null, ops: [], okOps: [], response: null, loading: false, error: null };

export const randomSecret = (n: number) => randomInt(rng, 2 ** n).toString(2).padStart(n, "0");

export const useBv = create<BvState>()((set, get) => {
  async function sync() {
    const { settings, secret, ops } = get();
    if (!settings || secret === null) return;
    set({ loading: true, error: null });
    try {
      const response = await run({ n_qubits: settings.qubits, ops, secret, noise: settings.noise });
      if (response) set({ response, okOps: ops, loading: false }); // null = an older request, ignore it
    } catch (error) {
      set({ ops: get().okOps, loading: false, error: error instanceof Error ? error.message : String(error) });
    }
  }

  const setOps = (ops: BvOp[]) => {
    set({ ops });
    void sync();
  };

  return {
    settings: null,
    ...IDLE,

    configure: (settings) => set({ settings, ...IDLE }),

    begin: (mode) => {
      const { settings } = get();
      if (!settings) return;
      set({ ...IDLE, mode, secret: randomSecret(settings.qubits) });
      void sync();
    },

    setSecret: (secret) => {
      const { mode, ops, settings } = get();
      if (mode !== "learn" || ops.length > 0 || !settings) return; // fixed once play starts
      if (secret.length !== settings.qubits || /[^01]/.test(secret)) return;
      set({ secret });
      void sync();
    },

    apply: (op) => {
      if (canApply(get(), op)) setOps([...get().ops, op]);
    },

    undo: () => {
      const { ops } = get();
      if (ops.length > 0) setOps(ops.slice(0, -1));
    },

    reset: () => {
      if (get().ops.length > 0) setOps([]);
    },

    retry: () => void sync(),

    leave: () => set({ settings: null, ...IDLE }),
  };
});

// ---------- Derived values (plain functions so they are easy to test) ----------

type View = Pick<BvState, "ops" | "response" | "secret">;

export const isMeasured = (s: View) => s.ops.includes("measure");

/** Same as CORRECT_ORDER in backend/app/engine/games/bv.py. */
export const CORRECT_ORDER: BvOp[] = ["h_all", "oracle", "h_all", "measure"];

/** How many ops match the correct order so far, or null once the player has left it. */
export function progress(s: Pick<View, "ops">): number | null {
  const onPath = s.ops.every((op, i) => op === CORRECT_ORDER[i]);
  return onPath ? s.ops.length : null;
}

/** Oracle calls = questions the quantum side asked. */
export const queries = (s: View) => s.ops.filter((op) => op === "oracle").length;

/** Backend limit (requirements 3.2: 10); unknown until the first response. */
export const maxOps = (s: View) => Number(s.response?.meta.max_ops ?? Infinity);

/** Only once the backend has answered; nothing after measure; stay under the op limit. */
export function canApply(s: View, op: BvOp): boolean {
  if (s.secret === null || s.response === null || isMeasured(s)) return false;
  if (op === "measure") return true;
  return s.ops.length < maxOps(s) - 1; // keep room for the final measure
}

/**
 * Probabilities of the current state, from the backend.
 * The last step has them mid-game; final.ideal is only filled after measure.
 * Empty before the first gate (the backend sends no step for the starting state).
 */
export function probabilities(s: View): number[] {
  return s.response?.steps.at(-1)?.probabilities ?? s.response?.final?.ideal?.probabilities ?? [];
}

/** Chance of reading the secret right now, or null if unknown. */
export function secretChance(s: View): number | null {
  const p = probabilities(s);
  return s.secret === null || p.length === 0 ? null : p[parseInt(s.secret, 2)];
}

/** The measured code, or null before measuring. */
export function measuredCode(s: View): string | null {
  return isMeasured(s) && s.response?.answer ? s.response.answer : null;
}
