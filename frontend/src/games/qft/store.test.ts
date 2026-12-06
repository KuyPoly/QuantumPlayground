import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RunResponse } from "../../shared/api/run";
import { useResults } from "../../shared/store/results";
import { DEFAULT_SETTINGS } from "../../shared/types";
import { qiskitCode } from "./components/CircuitCard";
import { layerRotations, rDeg } from "./components/PhaseView";
import { columns } from "./components/QftCircuit";
import { axisTicks, peakBins } from "./components/Spectrum";
import { noteHz, playTune, stopTune } from "./sound";
import { hintFor } from "./components/CoachCard";
import { canApply, correctOrder, foundNote, gatesSoFar, matchResult, measuredBin, noteChance, probabilities, progress, turn, useQft, userCorrect, userSteps } from "./store";
import { KEYS, TUNES, fold, noteName, noteNames, resonance, waveform } from "./tunes";

// The backend isn't called: run() is a mock that answers with a response shaped like the real one.
const run = vi.hoisted(() => vi.fn());
vi.mock("../../shared/api/run", () => ({ createRunner: () => run }));
// The hidden answer normally comes from the backend's H + measure circuit; here any number in range.
vi.mock("../../shared/api/random", () => ({ quantumRandomInt: async (max: number) => Math.floor(Math.random() * max) }));

const N = 128;
let answerBin = 0;

function fakeResponse(body: { ops: string[]; tune: { notes: number[] }; classical_algorithm?: string }): RunResponse {
  const note = body.tune.notes[0];
  const probs = Array.from({ length: N }, (_, i) => (i === note || i === N - note ? 0.5 : 0));
  const measured = body.ops.includes("measure");
  // Like the real /api/qft: a step per op (measure included), final/answer only after measure.
  return {
    steps: body.ops.map((op) => ({ op, probabilities: probs })),
    final: { ideal: measured ? { probabilities: probs, counts: {} } : null, noisy: null },
    success_rate: { ideal: 1, noisy: null },
    answer: measured ? answerBin.toString(2).padStart(7, "0") : null,
    classical: { answer: String(note), steps: body.classical_algorithm === "dft" ? 16384 : 896 },
    noise: { profile: "ideal", channels: [], parameters: {} },
    circuit: { depth: 0, gate_counts: measured ? { h: 7, cp: 21, swap: 3 } : {}, num_qubits: 7, diagram: null },
    meta: { n_layers: 7, max_ops: 9, gates_per_layer: [7, 6, 5, 4, 3, 2, 1], total_gates: 38 },
  };
}

const lastBody = () => run.mock.lastCall?.[0];
const flush = () => new Promise((r) => setTimeout(r, 0));
const q = () => useQft.getState();

beforeEach(() => {
  answerBin = 0;
  run.mockReset();
  run.mockImplementation(async (body) => fakeResponse(body));
  useQft.setState({ classical: "fft" }); // the bot choice is kept between matches, so reset it
  useResults.setState({ results: [] });
  q().configure(DEFAULT_SETTINGS); // 7 qubits, Bot vs Quantum
});

describe("tunes", () => {
  it("every built-in tune fits every qubit count (1 ≤ k < N/2 at n = 7)", () => {
    for (const t of TUNES) for (const k of t.notes) expect(k >= 1 && k < 64).toBe(true);
  });

  it("names notes like the piano keys (k × 110 Hz), and every tune note has a key", () => {
    expect(KEYS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect([1, 2, 3, 4, 5, 6, 12].map(noteName)).toEqual(["A2", "A3", "E4", "A4", "C♯5", "E5", "E6"]);
    expect(noteName(13)).toBe("1430 Hz");
    expect(noteNames([6, 4, 5])).toBe("A4, C♯5, E5"); // the Chord tune: an A major chord
    for (const t of TUNES) for (const k of t.notes) expect(KEYS).toContain(k);
  });

  it("a tuning fork matches fully on the tune's notes and not at all on others", () => {
    const chord = [4, 5, 6];
    expect(resonance(chord, 5, N)).toBeCloseTo(1);
    expect(resonance(chord, 7, N)).toBeCloseTo(0);
  });

  it("fold maps a bin and its mirror to the same note", () => {
    expect(fold(5, N)).toBe(5);
    expect(fold(N - 5, N)).toBe(5);
  });

  it("waveform has N samples and starts at the number of notes", () => {
    const w = waveform([3, 9], N);
    expect(w).toHaveLength(N);
    expect(w[0]).toBeCloseTo(2);
  });
});

describe("QFT store", () => {
  it("a match picks a built-in tune and sends its notes with no ops", async () => {
    await q().begin("match");
    expect(TUNES).toContain(q().tune);
    expect(lastBody()).toMatchObject({ n_qubits: 7, ops: [], tune: { notes: q().tune!.notes } });
    await flush();
    expect(q().response).not.toBeNull();
  });

  it("learn mode can change the tune only before the first move", async () => {
    q().begin("learn");
    await flush();
    q().pickTune("duet");
    await flush();
    expect(q().tune?.id).toBe("duet");
    q().apply("qft_layer");
    q().pickTune("bells"); // ignored: play has started
    expect(q().tune?.id).toBe("duet");
  });

  it("sends the whole op list on every change; undo and reset shorten it", async () => {
    q().begin("learn");
    await flush();
    q().apply("qft_layer");
    q().apply("qft_layer");
    expect(lastBody().ops).toEqual(["qft_layer", "qft_layer"]);
    q().undo();
    expect(lastBody().ops).toEqual(["qft_layer"]);
    q().reset();
    expect(lastBody().ops).toEqual([]);
  });

  it("buttons wait for the backend's first answer", async () => {
    run.mockImplementation(() => new Promise(() => {})); // the backend never answers
    await q().begin("match");
    q().apply("qft_layer");
    expect(q().ops).toEqual([]);
  });

  it("allows at most n layers, and nothing after measure", async () => {
    q().begin("learn");
    await flush();
    for (let i = 0; i < 7; i++) q().apply("qft_layer");
    expect(canApply(q(), "qft_layer")).toBe(false);
    expect(canApply(q(), "swap")).toBe(true);
    q().apply("measure");
    expect(canApply(q(), "swap")).toBe(false);
    expect(q().ops.filter((op) => op === "qft_layer")).toHaveLength(7);
  });

  it("a failed request rolls back to the last good op list", async () => {
    q().begin("learn");
    await flush();
    run.mockRejectedValueOnce(new Error("Start the backend to play"));
    q().apply("qft_layer");
    await flush();
    expect(q().ops).toEqual([]);
    expect(q().error).toBe("Start the backend to play");
  });

  it("tracks progress along layers → swap → measure", async () => {
    q().begin("learn");
    await flush();
    expect(progress(q())).toBe(0);
    q().apply("swap"); // swap before any layer: off the path
    expect(progress(q())).toBeNull();
    expect(correctOrder(3)).toEqual(["qft_layer", "qft_layer", "qft_layer", "swap", "measure"]);
  });

  it("reads probabilities, chance, gates and the measured note from the response", async () => {
    q().begin("learn"); // first tune: Low hum, note 1 (A2)
    await flush();
    expect(probabilities(q())).toEqual([]); // starting state: no step yet
    q().apply("qft_layer");
    q().apply("qft_layer");
    q().apply("swap");
    await flush();
    expect(noteChance(q())).toBeCloseTo(1);
    expect(gatesSoFar(q())).toBe(7 + 6 + 3); // two layers + one swap of ⌊7/2⌋ gates

    answerBin = N - 1; // the mirror bin still counts as note 1
    q().apply("measure");
    await flush();
    expect(measuredBin(q())).toBe(N - 1);
    expect(foundNote(q())).toBe(true);
  });
});

describe("Bot vs Quantum", () => {
  it("the bot uses FFT by default; DFT can be picked only before play starts", async () => {
    await q().begin("match");
    expect(lastBody().classical_algorithm).toBe("fft");
    await flush();
    q().setClassical("dft");
    expect(lastBody().classical_algorithm).toBe("dft");
    await flush();
    expect(q().response?.classical?.steps).toBe(16384);
    q().apply("qft_layer");
    q().setClassical("fft"); // ignored: play has started
    expect(q().classical).toBe("dft");
  });

  it("measuring decides the race: 31 gates beat 896 FFT steps", async () => {
    await q().begin("match");
    await flush();
    answerBin = q().tune!.notes[0];
    for (const op of correctOrder(7)) q().apply(op);
    await flush();
    const result = matchResult(q());
    expect(result?.results).toEqual([
      { competitor: "bot", steps: 896, correct: true },
      { competitor: "quantum", steps: 31, correct: true },
    ]);
    expect(result?.winner).toBe("quantum");
  });
});

describe("You vs Bot vs Quantum (S-6)", () => {
  beforeEach(async () => {
    q().configure({ ...DEFAULT_SETTINGS, match: "user-bot-quantum" });
    await q().begin("match");
    await flush();
  });

  it("takes turns: you, then the bot, then quantum", async () => {
    expect(turn(q())).toBe("you");
    q().finishBot(); // ignored: it's not the bot's turn yet
    expect(q().botDone).toBe(false);

    q().strike(q().tune!.notes[0]);
    nameAll();
    q().submit();
    expect(turn(q())).toBe("bot");
    expect(q().ops).toEqual([]); // quantum waits for the bot

    answerBin = q().tune!.notes[0];
    q().finishBot();
    expect(turn(q())).toBe("quantum");
    expect(lastBody().ops).toEqual(correctOrder(7));
    await flush();
    expect(turn(q())).toBe("done");
  });

  it("submitting with nothing picked also hands over to the bot first", () => {
    q().submit();
    expect(turn(q())).toBe("bot");
    expect(q().ops).toEqual([]);
  });

  it("saves all three competitors", async () => {
    useChord();
    answerBin = 4;
    q().strike(4);
    nameAll(); // 4 was struck; 5 and 6 are checked on submit
    q().submit();
    q().finishBot();
    await flush();
    expect(matchResult(q())?.results.map((r) => r.competitor)).toEqual(["user", "bot", "quantum"]);
    expect(useResults.getState().results).toMatchObject([{ match: "user-bot-quantum", steps: { user: 3 * 128, bot: 896, quantum: 31 } }]);
  });
});

/** Pick exactly the tune's notes on the keys. */
const nameAll = () => q().tune!.notes.forEach((k) => q().togglePick(k));

/** Make the hidden tune the Chord (A4, C♯5, E5 = notes 4, 5, 6), so step counts are known. */
const useChord = () => useQft.setState({ tune: TUNES.find((t) => t.id === "chord")! });

describe("You vs Quantum: tuning forks and keys", () => {
  beforeEach(async () => {
    q().configure({ ...DEFAULT_SETTINGS, match: "user-quantum" });
    await q().begin("match");
    await flush();
  });

  it("the player can't drive the circuit; quantum waits for the answer", () => {
    q().apply("qft_layer");
    expect(q().ops).toEqual([]);
  });

  it("each strike costs N operations; only keys A2 … E6 can be struck or picked", () => {
    q().strike(4);
    q().strike(4); // striking again costs again
    q().strike(0); // not a key
    q().strike(13); // not a key
    q().togglePick(99);
    expect(q().struck).toEqual([4, 4]);
    expect(q().picked).toEqual([]);
    expect(userSteps(q())).toBe(2 * 128);
  });

  it("tapping a key picks it, tapping again unpicks it", () => {
    q().togglePick(6);
    q().togglePick(4);
    expect(q().picked).toEqual([4, 6]);
    q().togglePick(6);
    expect(q().picked).toEqual([4]);
  });

  it("naming every note exactly is correct; submit starts quantum's full circuit", async () => {
    useChord();
    q().strike(4);
    nameAll();
    expect(userCorrect(q())).toBe(true);
    q().submit();
    expect(lastBody().ops).toEqual(correctOrder(7));
    q().strike(1); // ignored: the player's turn is over
    q().togglePick(12);
    answerBin = 4;
    await flush();
    expect(matchResult(q())?.results[0]).toEqual({ competitor: "user", steps: 3 * 128, correct: true });
  });

  it("picking and submitting without striking still costs N per note (a blind guess is never free)", async () => {
    useChord();
    nameAll();
    expect(userSteps(q())).toBe(3 * 128);
    q().strike(5); // a picked note that is then struck is only paid once
    expect(userSteps(q())).toBe(3 * 128);
    q().strike(9); // a struck note that isn't picked still costs
    expect(userSteps(q())).toBe(4 * 128);
    q().submit();
    answerBin = 4;
    await flush();
    expect(matchResult(q())?.results[0].steps).toBe(4 * 128);
  });

  it("a missing or extra note is wrong", async () => {
    useChord();
    const extra = KEYS.find((k) => !q().tune!.notes.includes(k))!;
    nameAll();
    q().togglePick(extra);
    expect(userCorrect(q())).toBe(false);
    q().togglePick(extra);
    q().togglePick(q().tune!.notes[0]); // now one is missing
    expect(userCorrect(q())).toBe(false);
    q().submit();
    answerBin = q().tune!.notes[0];
    await flush();
    const result = matchResult(q());
    expect(result?.results[0]).toEqual({ competitor: "user", steps: 2 * 128, correct: false }); // C♯5 + E5 checked
    expect(result?.winner).toBe("quantum");
  });
});

describe("Saving results (S-5)", () => {
  const finish = async () => {
    answerBin = q().tune!.notes[0];
    for (const op of correctOrder(7)) q().apply(op);
    await flush();
  };

  it("a finished match is saved once, with every competitor's steps", async () => {
    await q().begin("match");
    await flush();
    await finish();
    q().retry(); // the same answer again must not save a second result
    await flush();
    expect(useResults.getState().results).toHaveLength(1);
    expect(useResults.getState().results[0]).toMatchObject({ game: "qft", match: "bot-quantum", qubits: 7, noise: "ideal", steps: { bot: 896, quantum: 31 } });
  });

  it("learn mode is not a match: nothing is saved", async () => {
    q().begin("learn");
    await flush();
    await finish();
    expect(useResults.getState().results).toEqual([]);
  });

  it("You vs Quantum saves the player's operations (tests × N)", async () => {
    q().configure({ ...DEFAULT_SETTINGS, match: "user-quantum" });
    await q().begin("match");
    await flush();
    useChord();
    answerBin = 4;
    q().strike(2);
    q().strike(5);
    nameAll(); // struck 2 and 5; 4 and 6 are checked on submit
    q().submit();
    await flush();
    expect(useResults.getState().results).toMatchObject([{ match: "user-quantum", steps: { user: 4 * 128, quantum: 31 } }]);
  });

  it("a decided match can't be undone, and Play again starts a fresh one", async () => {
    await q().begin("match");
    await flush();
    await finish();
    q().undo();
    q().reset();
    expect(q().ops).toEqual(correctOrder(7));

    await q().begin("match"); // Play again
    expect(q().ops).toEqual([]);
    expect(q().struck).toEqual([]);
    expect(q().picked).toEqual([]);
    expect(q().submitted).toBe(false);
    expect(matchResult(q())).toBeNull();
  });
});

describe("Qiskit code tab", () => {
  it("numbers the layers, follows the player's order and hides the notes in a match", () => {
    const hidden = qiskitCode(7, ["qft_layer", "qft_layer", "swap", "measure"], null);
    expect(hidden).toContain("tune(qc)\nqft_layer(qc, 0)\nqft_layer(qc, 1)\nswap(qc)\nqc.measure_all()");
    expect(hidden).toContain("notes = ...");
    expect(hidden).not.toMatch(/notes = \[/);
    expect(qiskitCode(7, [], [4, 10, 20])).toContain("notes = [4, 10, 20]");
  });
});

describe("Tune sound", () => {
  it("plays note k at k × 110 Hz, so the key names are the real pitch", () => {
    expect(noteHz(1)).toBe(110); // A2 (Low hum)
    expect(noteHz(4)).toBe(440); // A4, concert pitch
    expect(noteHz(8)).toBe(880); // A5 (Whistle)
    for (const t of TUNES) for (const k of t.notes) expect(noteHz(k) >= 100 && noteHz(k) <= 2000).toBe(true);
  });

  it("never throws without an audio device (here: no AudioContext at all)", () => {
    expect(playTune([3])).toBe(false);
    expect(() => stopTune()).not.toThrow();
  });
});

describe("Spectrum numbers", () => {
  it("labels the axis every N/16 bars plus the last bar", () => {
    expect(axisTicks(128)).toEqual([0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, 104, 112, 120, 127]);
    expect(axisTicks(1024)[1]).toBe(64);
    expect(axisTicks(1024).at(-1)).toBe(1023);
  });

  it("numbers only the tall bars", () => {
    const p = Array(128).fill(0);
    p[3] = 0.5;
    p[125] = 0.5;
    p[40] = 0.01; // too small to label
    expect(peakBins(p)).toEqual([3, 125]);
  });
});

describe("Circuit drawing and phase dial", () => {
  it("draws each layer as H then controlled-R gates on the right qubits (same as backend qft.py)", () => {
    const cols = columns(3, ["qft_layer", "qft_layer", "qft_layer", "swap", "measure"]);
    expect(cols).toEqual([
      { kind: "tune" },
      { kind: "h", qubit: 2, layer: 1 },
      { kind: "r", k: 2, control: 1, target: 2, layer: 1 },
      { kind: "r", k: 3, control: 0, target: 2, layer: 1 },
      { kind: "h", qubit: 1, layer: 2 },
      { kind: "r", k: 2, control: 0, target: 1, layer: 2 },
      { kind: "h", qubit: 0, layer: 3 },
      { kind: "swap", a: 0, b: 2 },
      { kind: "measure" },
    ]);
    // The full QFT has n H + n(n−1)/2 R + ⌊n/2⌋ swaps, like the backend's gate_count.
    const full = columns(7, correctOrder(7).slice(0, -1));
    expect(full.filter((c) => c.kind === "h")).toHaveLength(7);
    expect(full.filter((c) => c.kind === "r")).toHaveLength(21);
    expect(full.filter((c) => c.kind === "swap")).toHaveLength(3);
  });

  it("the dial shows each layer's rotation angles", () => {
    expect(rDeg(2)).toBe(90);
    expect(rDeg(3)).toBe(45);
    expect(layerRotations(7, 1)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(layerRotations(7, 7)).toEqual([]); // the last layer is H only
    expect(layerRotations(7, 0)).toEqual([]);
  });
});

describe("Coach hints", () => {
  const base = { mode: "learn" as const, n: 7, layers: 0, swaps: 0, progress: 0, chance: null, notes: [3], measuredNote: null, found: null };

  it("walks through layers, swap and measure", () => {
    expect(hintFor(base).title).toMatch(/Pick a tune/);
    expect(hintFor({ ...base, layers: 3, progress: 3 }).kicker).toBe("Layer 3 of 7");
    expect(hintFor({ ...base, layers: 7, progress: 7 }).title).toBe("Every layer is done");
    expect(hintFor({ ...base, layers: 7, swaps: 1, progress: 8 }).kicker).toBe("Step 3 · Measure");
  });

  it("explains wrong orders", () => {
    expect(hintFor({ ...base, layers: 2, swaps: 1, progress: null }).title).toBe("Swapped too early");
    expect(hintFor({ ...base, layers: 3, measuredNote: 20, found: false }).body).toMatch(/Only 3 of 7 layers/);
  });

  it("guides the player's guessing turn, then reveals the notes", () => {
    const match = { ...base, mode: "match" as const };
    const turn0 = { strikes: 0, cost: 0, picked: [], correct: false, submitted: false };
    expect(hintFor({ ...match, solving: turn0 }).title).toBe("Name every note in the sound");
    expect(hintFor({ ...match, solving: { ...turn0, strikes: 2, cost: 256, picked: [4, 6] } }).title).toBe("You picked A4, E5");
    expect(hintFor({ ...match, solving: { ...turn0, picked: [1], correct: true, submitted: true } }).kicker).toBe("Quantum's turn");
    const done = hintFor({ ...match, notes: [4, 5, 6], layers: 7, swaps: 1, measuredNote: 5, found: true, solving: { strikes: 3, cost: 384, picked: [4, 5, 6], correct: true, submitted: true }, bot: { algorithm: "fft", steps: 896 } });
    expect(done.title).toBe("Quantum measured C♯5");
    expect(done.body).toMatch(/notes were A4, C♯5, E5/);
    expect(done.body).toMatch(/384 operations/);
    expect(done.body).toMatch(/FFT took 896 steps/);
  });
});
