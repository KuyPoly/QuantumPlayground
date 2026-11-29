// QFT game state (zustand). Every change sends the whole op list to the backend; the frontend never
// computes probabilities itself (requirements R1).

import { create } from "zustand";
import { createRunner, type RunResponse } from "../../shared/api/run";
import { createRng, randomInt } from "../../shared/sim/rng";
import type { GameSettings } from "../../shared/types";
import { TUNES, fold, type BuiltInTune } from "./tunes";

export type QftOp = "qft_layer" | "swap" | "measure";
/** learn: the player picks and sees the tune · match: the tune's notes are hidden until the end. */
export type Mode = "learn" | "match";

interface QftState {
  settings: GameSettings | null;
  mode: Mode | null;
  tune: BuiltInTune | null;
  ops: QftOp[];
  /** The op list the current response belongs to; a failed request rolls `ops` back to it. */
  okOps: QftOp[];
  response: RunResponse | null;
  loading: boolean;
  error: string | null;

  /** Setup screen done: show the intro. */
  configure: (settings: GameSettings) => void;
  /** Intro button chosen. A match gets a random hidden tune; learn starts with the first one. */
  begin: (mode: Mode) => void;
  /** Learn mode only, before the first move. */
  pickTune: (id: string) => void;
  apply: (op: QftOp) => void;
  undo: () => void;
  reset: () => void;
  /** Send the current op list again (e.g. after starting the backend). */
  retry: () => void;
  /** Back to the setup screen. */
  leave: () => void;
}

const run = createRunner("qft");
const rng = createRng();
const IDLE = { mode: null, tune: null, ops: [], okOps: [], response: null, loading: false, error: null };

export const useQft = create<QftState>()((set, get) => {
  /** Send the current op list; keeps the last good response while a new one loads. */
  async function sync() {
    const { settings, tune, ops } = get();
    if (!settings || !tune) return;
    set({ loading: true, error: null });
    try {
      const response = await run({ n_qubits: settings.qubits, ops, tune: { notes: tune.notes }, noise: settings.noise });
      if (!response) return; // an older request: ignore it
      set({ response, okOps: ops, loading: false });
    } catch (error) {
      // Undo the click that failed, so the screen matches the last real result.
      set({ ops: get().okOps, loading: false, error: error instanceof Error ? error.message : String(error) });
    }
  }

  const setOps = (ops: QftOp[]) => {
    set({ ops });
    void sync();
  };

  return {
    settings: null,
    ...IDLE,

    configure: (settings) => set({ settings, ...IDLE }),

    begin: (mode) => {
      if (!get().settings) return;
      const tune = mode === "match" ? TUNES[randomInt(rng, TUNES.length)] : TUNES[0];
      set({ ...IDLE, mode, tune });
      void sync();
    },

    pickTune: (id) => {
      const { mode, ops } = get();
      const tune = TUNES.find((t) => t.id === id);
      if (mode !== "learn" || ops.length > 0 || !tune) return; // the tune is fixed once play starts
      set({ tune, response: null });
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

type View = Pick<QftState, "ops" | "response" | "tune" | "settings">;

/** Same as correct_order in backend/app/engine/games/qft.py: every layer, then swap, then measure. */
export const correctOrder = (n: number): QftOp[] => [...Array<QftOp>(n).fill("qft_layer"), "swap", "measure"];

export const isMeasured = (s: Pick<View, "ops">) => s.ops.includes("measure");

export const layersDone = (s: Pick<View, "ops">) => s.ops.filter((op) => op === "qft_layer").length;

export const swapsDone = (s: Pick<View, "ops">) => s.ops.filter((op) => op === "swap").length;

/** Backend limit (requirements 3.2: n + 2); unknown until the first response. */
export const maxOps = (s: Pick<View, "response">) => Number(s.response?.meta.max_ops ?? Infinity);

/** How many ops match the correct order so far, or null once the player has left it. */
export function progress(s: Pick<View, "ops" | "settings">): number | null {
  if (!s.settings) return null;
  const order = correctOrder(s.settings.qubits);
  return s.ops.every((op, i) => op === order[i]) ? s.ops.length : null;
}

/** Only once the backend has answered; nothing after measure; at most n layers; keep room for measure. */
export function canApply(s: View, op: QftOp): boolean {
  if (!s.settings || !s.tune || s.response === null || isMeasured(s)) return false;
  if (op === "measure") return true;
  if (s.ops.length >= maxOps(s) - 1) return false;
  return op !== "qft_layer" || layersDone(s) < s.settings.qubits;
}

/**
 * Probabilities of each frequency bin now, from the backend (the last step).
 * Empty before the first gate: the starting state is the wave over time, drawn by the Waveform instead.
 */
export function probabilities(s: Pick<View, "response">): number[] {
  return s.response?.steps.at(-1)?.probabilities ?? [];
}

/** The measured frequency bin, or null before measuring. */
export function measuredBin(s: Pick<View, "ops" | "response">): number | null {
  if (!isMeasured(s) || !s.response?.answer) return null;
  return parseInt(s.response.answer, 2);
}

/** True when the measured bin is one of the tune's notes (bin y and N − y are the same note). */
export function foundNote(s: View): boolean | null {
  const bin = measuredBin(s);
  if (bin === null || !s.tune || !s.settings) return null;
  return s.tune.notes.includes(fold(bin, 2 ** s.settings.qubits));
}

/** Chance of measuring one of the tune's notes right now (learn mode), or null if unknown. */
export function noteChance(s: View): number | null {
  const p = probabilities(s);
  if (!s.tune || !s.settings || p.length === 0) return null;
  const size = 2 ** s.settings.qubits;
  return p.reduce((sum, prob, bin) => (s.tune!.notes.includes(fold(bin, size)) ? sum + prob : sum), 0);
}

/** Gates in the player's circuit so far: each layer's gates (from the backend's meta) + ⌊n/2⌋ per swap. */
export function gatesSoFar(s: View): number | null {
  const perLayer = s.response?.meta.gates_per_layer;
  if (!s.settings || !Array.isArray(perLayer)) return null;
  const layers = (perLayer as number[]).slice(0, layersDone(s)).reduce((a, b) => a + b, 0);
  return layers + swapsDone(s) * Math.floor(s.settings.qubits / 2);
}
