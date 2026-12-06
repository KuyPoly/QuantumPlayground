// Grover game state (zustand). Every change sends the whole op list to the backend; the frontend never
// computes probabilities itself (requirements R1).

import { create } from "zustand";
import { createRunner, type RunResponse } from "../../shared/api/run";
import { buildMatchResult, type MatchResult } from "../../shared/sim/match";
import { quantumRandomInt } from "../../shared/api/random";
import { useResults } from "../../shared/store/results";
import type { GameSettings } from "../../shared/types";

export type GroverOp = "oracle" | "diffuser" | "measure";
/** learn: the player picks and sees the target · match: the target is hidden until the end. */
export type Mode = "learn" | "match";

interface GroverState {
  settings: GameSettings | null;
  mode: Mode | null;
  target: number | null;
  ops: GroverOp[];
  /** The op list the current response belongs to; a failed request rolls `ops` back to it. */
  okOps: GroverOp[];
  response: RunResponse | null;
  loading: boolean;
  error: string | null;
  /** You vs Quantum: the chests the player opened, in order. */
  opened: number[];
  /** You vs Quantum: the player stopped opening chests (counts as not found). */
  gaveUp: boolean;

  /** Setup screen done: show the intro. */
  configure: (settings: GameSettings) => void;
  /** Intro button chosen. A match gets a random hidden target; learn waits for pickTarget. */
  begin: (mode: Mode) => Promise<void>;
  pickTarget: (target: number) => void;
  apply: (op: GroverOp) => void;
  /** You vs Quantum: open one chest. Finding the treasure (you, or the bot in a 3-way match) starts quantum's turn. */
  open: (chest: number) => void;
  /** You vs Quantum: stop searching; the player loses and quantum's turn starts. */
  giveUp: () => void;
  /** Player-driven circuit: replace it with the best circuit and measure. */
  skip: () => void;
  undo: () => void;
  reset: () => void;
  /** Send the current op list again (e.g. after starting the backend). */
  retry: () => void;
  /** Back to the setup screen. */
  leave: () => void;
}

const run = createRunner("grover");
const IDLE = { mode: null, target: null, ops: [], okOps: [], response: null, loading: false, error: null, opened: [], gaveUp: false };

export const useGrover = create<GroverState>()((set, get) => {
  /** Send the current op list; keeps the last good response while a new one loads. */
  async function sync() {
    const { settings, target, ops } = get();
    if (!settings || target === null) return;
    set({ loading: true, error: null });
    try {
      const response = await run({ n_qubits: settings.qubits, ops, target, noise: settings.noise });
      if (!response) return; // an older request: ignore it
      set({ response, okOps: ops, loading: false });
      // Each answer arrives once, so a finished match is saved exactly once (not on every page visit).
      const result = matchResult(get());
      if (result) useResults.getState().save(result, settings.noise.profile);
    } catch (error) {
      // Undo the click that failed, so the screen matches the last real result.
      set({ ops: get().okOps, loading: false, error: error instanceof Error ? error.message : String(error) });
    }
  }

  const setOps = (ops: GroverOp[]) => {
    set({ ops });
    void sync();
  };

  return {
    settings: null,
    ...IDLE,

    configure: (settings) => set({ settings, ...IDLE }),

    begin: async (mode) => {
      const { settings } = get();
      if (!settings) return;
      if (mode === "learn") {
        set({ ...IDLE, mode }); // learn waits for pickTarget
        return;
      }
      // A match hides the treasure in a chest picked by the backend's quantum random number circuit (H + measure).
      set({ ...IDLE, mode, loading: true });
      const target = await quantumRandomInt(2 ** settings.qubits);
      if (get().mode !== mode || get().target !== null) return; // left or restarted while waiting
      set({ target });
      void sync();
    },

    pickTarget: (target) => {
      const { mode, ops } = get();
      if (mode !== "learn" || ops.length > 0) return; // the target is fixed once play starts
      set({ target });
      void sync();
    },

    apply: (op) => {
      const { ops, target } = get();
      if (target === null || userSolves(get()) || !canApply(get(), op)) return;
      setOps([...ops, op]);
    },

    open: (chest) => {
      const s = get();
      // Needs the first response: quantum's turn uses the backend's optimal round count.
      if (!userSolves(s) || s.target === null || !s.response || searchOver(s) || s.opened.includes(chest) || botChests(s).includes(chest)) return;
      set({ opened: [...s.opened, chest] });
      // You vs Bot vs Quantum: the bot's reply turn is derived from `opened` (botChests), so it needs no state.
      if (searchOver(get())) setOps(quantumTurn(Number(s.response.meta.optimal_rounds)));
    },

    giveUp: () => {
      const s = get();
      if (!userSolves(s) || !s.response || searchOver(s)) return;
      set({ gaveUp: true });
      setOps(quantumTurn(Number(s.response.meta.optimal_rounds)));
    },

    skip: () => {
      const s = get();
      if (userSolves(s) || !s.response || !canApply(s, "measure")) return;
      setOps(quantumTurn(Number(s.response.meta.optimal_rounds)));
    },

    // The player can't edit quantum's circuit when they solve it themselves.
    undo: () => {
      const { ops } = get();
      if (ops.length > 0 && !userSolves(get())) setOps(ops.slice(0, -1));
    },

    reset: () => {
      if (get().ops.length > 0 && !userSolves(get())) setOps([]);
    },

    retry: () => void sync(),

    leave: () => set({ settings: null, ...IDLE }),
  };
});

// ---------- Derived values (plain functions so they are easy to test) ----------

type View = Pick<GroverState, "ops" | "response" | "target">;

export const isMeasured = (s: View) => s.ops.includes("measure");

/** Completed Grover rounds = diffusers applied. */
export const roundsDone = (s: View) => s.ops.filter((op) => op === "diffuser").length;

export const oracleCalls = (s: View) => s.ops.filter((op) => op === "oracle").length;

/** Backend limit (requirements 3.2: 3 × optimal × 2); unknown until the first response. */
export const maxOps = (s: View) => Number(s.response?.meta.max_ops ?? Infinity);

/** Only once the backend has answered; nothing after measure (the backend rejects it); stay under the op limit. */
export function canApply(s: View, op: GroverOp): boolean {
  if (s.target === null || s.response === null || isMeasured(s)) return false;
  if (op === "measure") return true;
  return s.ops.length < maxOps(s) - 1; // keep room for the final measure
}

/**
 * Probabilities of the current state, from the backend. Mid-game they are in the last step;
 * final.ideal is only filled after measure. With no ops yet the state is H on every qubit, which the
 * backend returns no step for: every chest has 1/N (N from the backend's meta).
 */
export function probabilities(s: View): number[] {
  const r = s.response;
  if (!r) return [];
  const p = r.steps.at(-1)?.probabilities ?? r.final.ideal?.probabilities;
  if (p) return p;
  const size = Number(r.meta.N);
  return size > 0 ? Array(size).fill(1 / size) : [];
}

/** The target's probability now, or null if unknown. */
export function targetChance(s: View): number | null {
  const p = probabilities(s);
  return s.target === null || p.length === 0 ? null : p[s.target];
}

/** Target probability after each completed round, from the backend's per-step probabilities. */
export function roundChances(s: View): number[] {
  if (!s.response || s.target === null) return [];
  const target = s.target;
  return s.response.steps.filter((step) => step.op === "diffuser").map((step) => step.probabilities[target]);
}

/** The measured chest as an index, or null before measuring. */
export function measuredChest(s: View): number | null {
  if (!isMeasured(s) || !s.response?.answer) return null;
  return parseInt(s.response.answer, 2);
}

// ---------- Matches ----------

/**
 * True when the player searches classically (You vs Quantum, You vs Bot vs Quantum): they open chests,
 * then the quantum circuit runs by itself. In Bot vs Quantum the player drives the circuit.
 */
export const userSolves = (s: Pick<GroverState, "mode" | "settings">) =>
  s.mode === "match" && s.settings !== null && s.settings.match !== "bot-quantum";

/** Quantum's turn: the best circuit, (Oracle · Diffuser) × optimal rounds, then Measure. */
export function quantumTurn(optimal: number): GroverOp[] {
  return [...Array.from({ length: optimal }, (): GroverOp[] => ["oracle", "diffuser"]).flat(), "measure"];
}

/** True once the player has opened the treasure chest. */
export const userFound = (s: Pick<GroverState, "opened" | "target">) => s.target !== null && s.opened.includes(s.target);

/**
 * You vs Bot vs Quantum: the bot takes a turn after each chest the player opens and finds empty.
 * It opens chests 0, 1, 2… in order (the backend's linear search, so its steps match `classical.steps`)
 * and stops once it opens the treasure.
 */
export function botChests(s: Pick<GroverState, "mode" | "settings" | "opened" | "target">): number[] {
  if (!userSolves(s) || s.settings?.match !== "user-bot-quantum" || s.target === null) return [];
  const turns = s.opened.filter((chest) => chest !== s.target).length;
  return Array.from({ length: Math.min(turns, s.target + 1) }, (_, i) => i);
}

export const botFound = (s: Pick<GroverState, "mode" | "settings" | "opened" | "target">) => s.target !== null && botChests(s).includes(s.target);

/** The classical search ends when the player or the bot opens the treasure, or the player gives up. */
export const searchOver = (s: Pick<GroverState, "mode" | "settings" | "opened" | "target" | "gaveUp">) => userFound(s) || botFound(s) || s.gaveUp;

/** The finished match, or null while it's still being played. The winner rule lives in match.ts. */
export function matchResult(s: Pick<GroverState, "mode" | "settings" | "ops" | "response" | "target" | "opened">): MatchResult | null {
  if (s.mode !== "match" || !s.settings || !s.response || measuredChest(s) === null) return null;
  const user = userSolves(s) ? { steps: s.opened.length, correct: userFound(s) } : undefined;
  return buildMatchResult({ game: "grover", match: s.settings.match, qubits: s.settings.qubits, response: s.response, user });
}
