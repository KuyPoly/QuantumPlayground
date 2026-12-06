// QFT game state (zustand). Every change sends the whole op list to the backend; the frontend never
// computes probabilities itself (requirements R1).

import { create } from "zustand";
import { createRunner, type RunResponse } from "../../shared/api/run";
import { buildMatchResult, type MatchResult } from "../../shared/sim/match";
import { quantumRandomInt } from "../../shared/api/random";
import { useResults } from "../../shared/store/results";
import type { GameSettings } from "../../shared/types";
import { KEYS, TUNES, fold, type BuiltInTune } from "./tunes";

export type QftOp = "qft_layer" | "swap" | "measure";
/** learn: the player picks and sees the tune · match: the tune's notes are hidden until the end. */
export type Mode = "learn" | "match";
/** The classical bot: DFT (N² steps) or FFT (N·log₂N steps), run by the backend. */
export type Classical = "dft" | "fft";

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
  /** Which classical algorithm the bot uses. Kept between matches. */
  classical: Classical;
  /** You vs Quantum: the tuning forks the player struck (tested), in order. Each costs N operations. */
  struck: number[];
  /** You vs Quantum: the keys the player thinks are in the sound. */
  picked: number[];
  /** You vs Quantum: the player submitted their answer; their turn is over. */
  submitted: boolean;
  /** You vs Bot vs Quantum: the bot's turn has been shown, so quantum can play. */
  botDone: boolean;

  /** Setup screen done: show the intro. */
  configure: (settings: GameSettings) => void;
  /** Intro button chosen. A match gets a random hidden tune; learn starts with the first one. */
  begin: (mode: Mode) => Promise<void>;
  /** Learn mode only, before the first move. */
  pickTune: (id: string) => void;
  apply: (op: QftOp) => void;
  /** Pick the bot's algorithm; only before play starts. */
  setClassical: (classical: Classical) => void;
  /** You vs Quantum: strike the tuning fork of one note to test it against the sound (costs N). */
  strike: (note: number) => void;
  /** You vs Quantum: select or unselect a key as one of the tune's notes. */
  togglePick: (note: number) => void;
  /** You vs Quantum: lock in the picked keys; then the bot (3-way) and quantum play. */
  submit: () => void;
  /** You vs Bot vs Quantum: the bot's turn finished on screen; quantum takes its turn. */
  finishBot: () => void;
  undo: () => void;
  reset: () => void;
  /** Send the current op list again (e.g. after starting the backend). */
  retry: () => void;
  /** Back to the setup screen. */
  leave: () => void;
}

const run = createRunner("qft");
const IDLE = { mode: null, tune: null, ops: [], okOps: [], response: null, loading: false, error: null, struck: [], picked: [], submitted: false, botDone: false };

export const useQft = create<QftState>()((set, get) => {
  /** Send the current op list; keeps the last good response while a new one loads. */
  async function sync() {
    const { settings, tune, ops, classical } = get();
    if (!settings || !tune) return;
    set({ loading: true, error: null });
    try {
      const response = await run({ n_qubits: settings.qubits, ops, tune: { notes: tune.notes }, noise: settings.noise, classical_algorithm: classical });
      if (!response) return; // an older request: ignore it
      const wasDecided = matchResult(get()) !== null;
      set({ response, okOps: ops, loading: false });
      // Save only when this answer decides the match, so a repeat request (retry) can't save it twice.
      const result = matchResult(get());
      if (result && !wasDecided) useResults.getState().save(result, settings.noise.profile);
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
    classical: "fft",
    ...IDLE,

    configure: (settings) => set({ settings, ...IDLE }),

    begin: async (mode) => {
      if (!get().settings) return;
      if (mode === "learn") {
        set({ ...IDLE, mode, tune: TUNES[0] });
        void sync();
        return;
      }
      // A match hides a tune picked by the backend's quantum random number circuit (H + measure).
      set({ ...IDLE, mode, loading: true });
      const tune = TUNES[await quantumRandomInt(TUNES.length)];
      if (get().mode !== mode || get().tune !== null) return; // left or restarted while waiting
      set({ tune });
      void sync();
    },

    pickTune: (id) => {
      const { mode, ops } = get();
      const tune = TUNES.find((t) => t.id === id);
      if (mode !== "learn" || ops.length > 0 || !tune) return; // the tune is fixed once play starts
      set({ tune, response: null });
      void sync();
    },

    // In You vs Quantum the player can't edit quantum's circuit: it runs by itself.
    apply: (op) => {
      if (!userSolves(get()) && canApply(get(), op)) setOps([...get().ops, op]);
    },

    setClassical: (classical) => {
      const s = get();
      if (classical === s.classical || s.ops.length > 0 || s.struck.length > 0 || s.picked.length > 0) return; // fixed once play starts
      set({ classical });
      void sync();
    },

    strike: (note) => {
      const s = get();
      if (turn(s) !== "you" || !s.response || !KEYS.includes(note)) return;
      set({ struck: [...s.struck, note] }); // striking the same fork again is allowed, and costs N again
    },

    togglePick: (note) => {
      const s = get();
      if (turn(s) !== "you" || !KEYS.includes(note)) return;
      set({ picked: s.picked.includes(note) ? s.picked.filter((k) => k !== note) : [...s.picked, note].sort((a, b) => a - b) });
    },

    submit: () => {
      const s = get();
      if (turn(s) !== "you" || !s.response) return;
      set({ submitted: true });
      // Quantum's turn (3-way: the bot plays first, see finishBot).
      if (!threeWay(s)) setOps(correctOrder(s.settings!.qubits));
    },

    finishBot: () => {
      const s = get();
      if (turn(s) !== "bot") return;
      set({ botDone: true });
      setOps(correctOrder(s.settings!.qubits)); // quantum's turn
    },

    // A decided match is final (it's already saved), so undo and reset stop working.
    undo: () => {
      const { ops } = get();
      if (ops.length > 0 && !userSolves(get()) && !matchResult(get())) setOps(ops.slice(0, -1));
    },

    reset: () => {
      if (get().ops.length > 0 && !userSolves(get()) && !matchResult(get())) setOps([]);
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

// ---------- Matches ----------

/**
 * True when the player solves it classically (You vs Quantum, You vs Bot vs Quantum): they strike tuning
 * forks and name the notes, then the quantum circuit runs by itself. In Bot vs Quantum the player drives the circuit.
 */
export const userSolves = (s: Pick<QftState, "mode" | "settings">) => s.mode === "match" && s.settings !== null && s.settings.match !== "bot-quantum";

/** True when this match has a classical bot. */
export const hasBot = (s: Pick<QftState, "mode" | "settings">) => s.mode === "match" && s.settings !== null && s.settings.match !== "user-quantum";

/** The player named the tune exactly: the picked keys are all of its notes and nothing else. */
export const userCorrect = (s: Pick<QftState, "picked" | "tune">) =>
  s.tune !== null && s.picked.length === s.tune.notes.length && s.tune.notes.every((k) => s.picked.includes(k));

/**
 * Notes the player tested: every fork they struck, plus every picked key they never struck (submitting an
 * answer checks it against the sound too). So a blind guess is never free.
 */
export const userTests = (s: Pick<QftState, "struck" | "picked">) => s.struck.length + s.picked.filter((k) => !s.struck.includes(k)).length;

/** The player's classical cost: each test compares one note with all N samples (N operations). */
export const userSteps = (s: Pick<QftState, "struck" | "picked" | "settings">) => userTests(s) * 2 ** (s.settings?.qubits ?? 0);

/** You vs Bot vs Quantum: the player plays first, then the bot, then quantum (requirements 4). */
export const threeWay = (s: Pick<QftState, "mode" | "settings">) => s.mode === "match" && s.settings?.match === "user-bot-quantum";

/** Whose turn it is in a match where the player guesses; null in learn mode and Bot vs Quantum. */
export function turn(s: Pick<QftState, "mode" | "settings" | "submitted" | "botDone" | "ops" | "response">): "you" | "bot" | "quantum" | "done" | null {
  if (!userSolves(s)) return null;
  if (!s.submitted) return "you";
  if (threeWay(s) && !s.botDone) return "bot";
  return measuredBin(s) === null ? "quantum" : "done";
}

/** The finished match, or null while it's still being played. The winner rule lives in match.ts. */
export function matchResult(s: Pick<QftState, "mode" | "settings" | "ops" | "response" | "struck" | "picked" | "tune">): MatchResult | null {
  if (s.mode !== "match" || !s.settings || !s.response || measuredBin(s) === null) return null;
  const user = userSolves(s) ? { steps: userSteps(s), correct: userCorrect(s) } : undefined;
  return buildMatchResult({ game: "qft", match: s.settings.match, qubits: s.settings.qubits, response: s.response, user });
}

/** Gates in the player's circuit so far: each layer's gates (from the backend's meta) + ⌊n/2⌋ per swap. */
export function gatesSoFar(s: View): number | null {
  const perLayer = s.response?.meta.gates_per_layer;
  if (!s.settings || !Array.isArray(perLayer)) return null;
  const layers = (perLayer as number[]).slice(0, layersDone(s)).reduce((a, b) => a + b, 0);
  return layers + swapsDone(s) * Math.floor(s.settings.qubits / 2);
}
