// Bernstein-Vazirani game state (zustand). Every change sends the whole op list to the backend;
// the frontend never computes probabilities itself (requirements R1).

import { create } from "zustand";
import { api } from "../../shared/api/client";
import { createRunner, isOffline, OFFLINE_MESSAGE, type RunResponse } from "../../shared/api/run";
import { buildMatchResult, type MatchResult } from "../../shared/sim/match";
import { useResults } from "../../shared/store/results";
import type { GameSettings } from "../../shared/types";

export type BvOp = "h_all" | "oracle" | "measure";
/** learn: the player sees and can change the secret · match: the secret is hidden until the end. */
export type Mode = "learn" | "match";

/** One yes/no question in You vs Quantum: the bits the player picked and the oracle's answer s·x mod 2. */
export interface Question {
  query: string;
  answer: 0 | 1;
}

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
  /** You vs Quantum: the player's questions and final guess. */
  questions: Question[];
  guess: string | null;

  configure: (settings: GameSettings) => void;
  /** Intro button chosen: start with a secret from the backend (H on every qubit + measure). */
  begin: (mode: Mode) => Promise<void>;
  /** Learn mode only, before the first move. */
  setSecret: (secret: string) => void;
  apply: (op: BvOp) => void;
  /** You vs Quantum: ask about the bits set to 1 in `query`. */
  ask: (query: string) => void;
  /** You vs Quantum: lock in a guess, then quantum takes its turn. */
  submitGuess: (code: string) => void;
  undo: () => void;
  reset: () => void;
  retry: () => void;
  leave: () => void;
}

const run = createRunner("bv");
const IDLE = { mode: null, secret: null, ops: [], okOps: [], response: null, loading: false, error: null, questions: [], guess: null };

/** The backend runs H on n qubits and measures once, so each bit is a fair quantum coin flip. */
export const fetchSecret = async (n: number) => (await api.get<{ secret: string }>(`/bv/secret?n=${n}`)).secret;

export const useBv = create<BvState>()((set, get) => {
  async function sync() {
    const { settings, secret, ops } = get();
    if (!settings || secret === null) return;
    set({ loading: true, error: null });
    try {
      const response = await run({ n_qubits: settings.qubits, ops, secret, noise: settings.noise });
      if (!response) return; // an older request: ignore it
      set({ response, okOps: ops, loading: false });
      // Each answer arrives once, so a finished match is saved exactly once (not on every page visit).
      const result = matchResult(get());
      if (result) useResults.getState().save(result, settings.noise.profile);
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

    begin: async (mode) => {
      const { settings } = get();
      if (!settings) return;
      set({ ...IDLE, mode, loading: true });
      try {
        const secret = await fetchSecret(settings.qubits);
        if (get().mode !== mode || get().secret !== null) return; // left or restarted while waiting
        set({ secret });
        void sync();
      } catch (error) {
        const message = isOffline(error) ? OFFLINE_MESSAGE : error instanceof Error ? error.message : String(error);
        set({ loading: false, error: message });
      }
    },

    setSecret: (secret) => {
      const { mode, ops, settings } = get();
      if (mode !== "learn" || ops.length > 0 || !settings) return; // fixed once play starts
      if (secret.length !== settings.qubits || /[^01]/.test(secret)) return;
      set({ secret });
      void sync();
    },

    apply: (op) => {
      if (!userSolves(get()) && canApply(get(), op)) setOps([...get().ops, op]);
    },

    ask: (query) => {
      const { secret, guess, questions } = get();
      if (!userSolves(get()) || secret === null || guess !== null || !isCode(query, secret.length)) return;
      set({ questions: [...questions, { query, answer: parity(secret, query) }] });
    },

    submitGuess: (code) => {
      const { secret, guess } = get();
      if (!userSolves(get()) || secret === null || guess !== null || !isCode(code, secret.length)) return;
      set({ guess: code });
      setOps(CORRECT_ORDER); // quantum's turn: the textbook circuit, run on the backend
    },

    undo: () => {
      const { ops } = get();
      if (ops.length > 0) setOps(ops.slice(0, -1));
    },

    reset: () => {
      if (get().ops.length > 0) setOps([]);
    },

    retry: () => {
      const { mode, secret } = get();
      if (mode && secret === null) void get().begin(mode); // the secret itself failed to arrive
      else void sync();
    },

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

// ---------- Matches ----------

const isCode = (code: string, n: number) => code.length === n && /^[01]+$/.test(code);

/** The classical BV oracle: s·x mod 2, i.e. 1 when the secret has an odd number of 1s among the picked bits. */
export function parity(secret: string, query: string): 0 | 1 {
  let ones = 0;
  for (let i = 0; i < secret.length; i++) if (secret[i] === "1" && query[i] === "1") ones++;
  return (ones % 2) as 0 | 1;
}

/**
 * True when the player solves it classically (You vs Quantum, You vs Bot vs Quantum): they ask questions
 * and guess, then the quantum circuit runs by itself. In Bot vs Quantum the player drives the circuit.
 */
export const userSolves = (s: Pick<BvState, "mode" | "settings">) => s.mode === "match" && s.settings !== null && s.settings.match !== "bot-quantum";

/**
 * You vs Bot vs Quantum: the bot asks one question after each of yours. It checks one bit at a time,
 * left to right (the backend's classical solver, so its steps match `classical.steps`), and stops after n.
 */
export function botQuestions(s: Pick<BvState, "mode" | "settings" | "secret" | "questions">): Question[] {
  if (!userSolves(s) || s.settings?.match !== "user-bot-quantum" || s.secret === null) return [];
  const n = s.secret.length;
  return Array.from({ length: Math.min(s.questions.length, n) }, (_, i) => {
    const query = "0".repeat(i) + "1" + "0".repeat(n - i - 1);
    return { query, answer: parity(s.secret!, query) };
  });
}

/** The finished match, or null while it's still being played. The winner rule lives in match.ts. */
export function matchResult(s: Pick<BvState, "mode" | "settings" | "ops" | "response" | "secret" | "questions" | "guess">): MatchResult | null {
  if (s.mode !== "match" || !s.settings || !s.response || measuredCode(s) === null) return null;
  const user = userSolves(s) ? { steps: s.questions.length, correct: s.guess === s.secret } : undefined;
  return buildMatchResult({ game: "bv", match: s.settings.match, qubits: s.settings.qubits, response: s.response, user });
}
