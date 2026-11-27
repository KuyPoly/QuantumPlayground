# Quantum Playground: Project Backlog

**Deadline:** Sunday, Nov 29 · **Team:** Darong (lead), Chanrat, Chhenghab, Seavthean, Poly

How to read this file:
- `🎨 Frontend` = React/TypeScript in `frontend/` · `⚙️ Backend` = Python/Qiskit in `backend/`
- **(port)** = copy and adapt from the old repo `KuyPoly/Quantum-Playground`, branch `feat/frontend-games`
  (paths below like `old: sim/grover.ts` mean `frontend/src/sim/grover.ts` in the old repo)
- **(new)** = write from scratch
- 🔴 Must (Saturday) · 🟡 Should (Sunday) · ⚪ Nice (only if time left)
- ⏱ = estimated hours · ⏳ = must wait for another task
- Tick `[x]` when the task meets its **Done when** list.

---

## 0. Project goal

Three browser games that each race a **classical algorithm** against a **quantum algorithm**:

| Game | Route | Algorithm | Quantum cost | Classical cost |
|---|---|---|---|---|
| Treasure Hunt | `/game1` | Grover's search | about (π/4)·√N rounds | about N/2 checks (N worst) |
| Secret Code | `/game2` | Bernstein-Vazirani | 1 query | n queries |
| Melody Detective | `/game3` | Quantum Fourier Transform | about n²/2 gates | DFT N², FFT N·log₂N steps |

(N = 2^n, n = number of qubits.)

**The project is finished when:**
1. All 3 games can be played from start to result, at 6 to 10 qubits.
2. Every game offers the 3 match types and the 5 noise types × 3 strengths.
3. The result screen shows steps and success rate for every competitor, ideal vs noisy.
4. The Compare board shows saved results.
5. The backend returns real Qiskit results, and the Qiskit cross-check passes.
6. `npm run build`, `npm test`, `npm run test:e2e` and `pytest` all pass on `main`.

---

## 1. Team decisions (already made, so nobody waits)

| Question | Decision |
|---|---|
| Game flow | **Intro → Setup (match, qubits, noise) → Play → Result**. Setup uses the existing `shared/ui/GameSetup.tsx`. |
| Old tutorial modes (Grover Learn/Watch, QFT story stages) | Keep them as a **"Practice"** option on the game's Intro screen. The **match** replaces the old Hunt mode / rival / DFT-FFT buttons. |
| You vs Bot vs Quantum | **Take turns**, not a live race: the player plays first, then the bot's and the quantum run's results are revealed side by side. |
| Gameplay simulator | **Browser only** (instant, offline). The backend is used for the Qiskit check and the API, not during play. |
| Qubits | min 6, default 7, max 10 (already in `shared/types.ts` → `QUBITS`). |
| Winner rule | Among competitors who got the **correct answer**, the one with the **fewest steps** wins. Tie → quantum wins. Nobody correct → no winner. |
| Success rate | Quantum: run the quantum game **100 times** with the same settings and count correct answers (once ideal, once with the chosen noise). Bot: always 100% (it is exact). User: 100% or 0% for their one attempt. |

---

## 2. Shared contracts (Darong posts these Saturday 10:00, everyone builds against them)

These are the agreements between members. Write your code to match them. If you need a change, ask Darong in the chat. Don't change them on your own.

### 2.1 What counts as one "step"

| Game | User step | Bot step | Quantum step |
|---|---|---|---|
| Grover | opening one chest | checking one chest | one Grover round (one oracle call) |
| BV | asking one question (one query) | one query | the single query (always 1) |
| QFT | one guess at a note | one DFT/FFT operation | one gate of the QFT circuit |

### 2.2 Match result (what every game gives to `match.ts` and `ResultModal`)

| Field | Meaning |
|---|---|
| game | `"grover"`, `"bv"` or `"qft"` |
| settings | the `GameSettings` from the setup screen (match type, qubits, noise) |
| user | steps used, whether the answer was correct (missing in Bot vs Quantum) |
| bot | steps used, whether the answer was correct (missing in You vs Quantum) |
| quantum | steps used, whether the answer was correct, **ideal success rate**, **noisy success rate** |
| winner | `"user"`, `"bot"`, `"quantum"` or none (decided by `match.ts`, not by the game) |

### 2.3 What each game must provide

1. A **quantum run** function in `sim/`: takes qubits + secret/target + noise + random generator → returns the answer and the steps.
2. A **bot run** function in `sim/bot.ts`: takes qubits + secret/target → returns the answer and the steps.
3. The **user steps**, counted by the game's store while the player plays.

### 2.4 Shared files you will import (from Darong)

| File | Gives you |
|---|---|
| `shared/types.ts` | `GameSettings`, `MatchType`, `NoiseSettings`, `QUBITS` (already done) |
| `shared/sim/rng.ts` | seeded random numbers + picking an index by probability |
| `shared/sim/noise.ts` | which error (X / Y / Z / none) hits a qubit; readout flip |
| `shared/sim/match.ts` | who plays, winner, success-rate helper |
| `shared/ui/ResultModal.tsx` | the result screen |
| `shared/store/profile.ts` | `addResult()` to save a match |

---

## 3. Schedule

| Time | Darong | Chanrat | Chhenghab | Seavthean | Poly |
|---|---|---|---|---|---|
| **Sat 09:00** | 🗣 Kick-off call (15 min): read sections 1 and 2 together |||||
| Sat 09–12 | D-1 → D-5 (contracts first) | C-1 → C-3 | H-1 → H-3 | S-1 → S-3 | P-1 → P-4 |
| **Sat 12:00** | 🗣 Check-in: shared files merged? |||||
| Sat 13–18 | D-6 → D-9 | C-4 → C-6 | H-4 → H-6 | S-4 → S-6 | P-5 → P-6 |
| Sat 18–22 | D-10, reviews | C-7 | H-7 | S-7 | P-7 |
| **Sat 22:00** | 🗣 Check-in: **all 3 games playable?** If not, re-plan Sunday. |||||
| Sun 09–13 | D-11 → D-13 | C-8 → C-9 | H-8 → H-9 | S-8 → S-10 | P-8 → P-9 |
| **Sun 13:00** | 🗣 Check-in + **code freeze**: only bug fixes after this |||||
| Sun 13–16 | Q-1 test matrix (everyone), fix bugs |||||
| **Sun 16:00** | Q-2 final checks, merge, tag release |||||

Check-ins are 10 minutes. Each person says: what I finished, what I'm doing next, what blocks me.

---

## 4. Definition of Done (every task)

A task is only `[x]` when:
- [ ] It meets every point in its **Done when** list
- [ ] `npm run build` passes (frontend) / the backend starts (`uvicorn app.main:app`)
- [ ] `npm test` / `pytest` pass, with **new tests** for any new maths
- [ ] No errors in the browser console
- [ ] Pushed on a branch, pull request opened, reviewed and merged into `main`

---

## 5. Darong: Shared core

📁 `frontend/src/shared/` · Total ⏱ about 15 h

### Saturday

- [ ] **D-1** `🎨 Frontend` 🔴 **Noise** (port) ⏱ 1 h
  - **File:** `shared/sim/noise.ts` · old: `sim/noise.ts`
  - **What:** decides, for one qubit in one circuit layer, whether an error happens and which one.
    Readout noise is separate: it flips bits of the final answer only.
  - **Steps:**
    1. Copy the old file's `pickError` and `readoutFlip`.
    2. Change it to use `NoiseSettings` from `shared/types.ts` (fields `type` and `strength`, names `"bit-flip"`, `"phase-flip"`, …).
    3. Add the `"none"` case: never an error.
    4. Delete what `shared/types.ts` already has (strengths, labels). Keep the help texts and the "textbook noise models" note.
  - **Done when:** `"none"` never errors; bit flip only gives X; phase flip only Z; depolarizing gives X, Y and Z about equally; readout gives no layer errors.

- [ ] **D-2** `🎨 Frontend` 🔴 **Noise tests** (new) ⏱ 1 h
  - **File:** `shared/sim/noise.test.ts` (look at `rng.test.ts` for the style)
  - **Test:** each rule from D-1 "Done when"; with strength 0.1 over 10,000 tries the error rate is between 8% and 12%; readout flips about the right share of bits. Use a fixed seed.

- [ ] **D-3** `🎨 Frontend` 🔴 **Random helpers** (port) ⏱ 0.5 h
  - **File:** `shared/sim/rng.ts` · old: `sim/rng.ts`
  - **What:** add `sampleIndex` (pick an index using a list of probabilities: this is how measurement works) and `gauss`. Both games need them.
  - **Done when:** a test shows `sampleIndex` with probabilities [0, 1, 0] always returns 1.

- [ ] **D-4** `🎨 Frontend` 🔴 **Match controller** (new) ⏱ 2.5 h
  - **File:** `shared/sim/match.ts`
  - **What:** the rules of a match, shared by all 3 games, so they behave the same.
  - **Must provide:**
    1. Which competitors play for a given match type (e.g. Bot vs Quantum → bot + quantum).
    2. The winner, using the winner rule in section 1.
    3. A success-rate helper: given a "run the quantum game once" function, run it 100 times and return the share of correct answers.
    4. Building the match result (section 2.2) from the pieces each game gives.
  - **Done when:** works for all 3 match types; follows the winner rule exactly; success rate is between 0 and 1.

- [ ] **D-5** `🎨 Frontend` 🔴 **Match tests** (new) ⏱ 1 h
  - **File:** `shared/sim/match.test.ts`
  - **Test:** each match type gives the right competitors; fewest correct steps wins; tie → quantum; wrong answer can't win; nobody correct → no winner; success rate of an always-correct run is 1 and of an always-wrong run is 0.

- [ ] **D-6** `🎨 Frontend` 🔴 **Result screen** (new, ideas from old `ui/ResultModal.tsx`) ⏱ 2 h
  - **File:** `shared/ui/ResultModal.tsx`
  - **Shows:** the winner; one column per competitor who played (You / Bot / Quantum) with steps and correct ✓/✗; the quantum success rate; buttons **Play again** and **Back to setup**.
  - **Post in the group chat** what the component needs as input (section 2.2) as soon as it's decided.
  - **Done when:** works with 2 competitors and with 3; fits on a 1280×800 screen; buttons work.

- [ ] **D-7** `🎨 Frontend` 🔴 **Circuit model + cost formulas** (port) ⏱ 1 h
  - **Files:** `shared/sim/circuit.ts`, `shared/sim/cost.ts` · old: same names
  - **What:** the circuit model (gates in columns) that `CircuitView` draws, and the formulas for N/2, N², N·log N.
    Keep `buildGroverCircuit` and `buildQftCircuit` here so game owners can call them.
  - **Done when:** the old circuit tests pass in the new place.

- [ ] **D-8** `🎨 Frontend` 🔴 **Shared UI** (port) ⏱ 2 h
  - **Folder:** `shared/ui/` · old: `ui/`
  - **Port:** `CircuitView`, `Stepper`, `Intro`, `Menu`, `Lamp`, `audio.ts`, `format.ts`.
    Do **not** port the old `Shell` and `router`: the new ones already exist.
  - **Change:** Intro gets a **Start match** button (→ GameSetup) and a **Practice** button (→ old tutorial modes).
  - **Done when:** each component can be shown on a test page without errors.

### Sunday

- [ ] **D-9** `🎨 Frontend` 🟡 **Ideal vs noisy on the result screen** (new) ⏱ 1 h
  - **What:** when noise is on, show the quantum success rate **ideal** and **noisy** side by side (two bars), with the text "These are textbook noise models, not a specific device."
  - **Done when:** noise off → one number; noise on → both numbers with the drop visible.

- [ ] **D-10** `🎨 Frontend` 🟡 **Profile** (port) ⏱ 1 h
  - **File:** `shared/store/profile.ts` · old: `store/profile.ts`
  - **What:** merge the old ranks and XP rules into the new store. Saved results must use the match result format (2.2).
  - **Done when:** a finished match adds XP and appears on the Compare board after a page reload.

- [ ] **D-11** `🔀 Both` 🟡 **Review and merge** ⏱ 2 h (spread over both days)
  - Review each pull request within 1 hour. Check the Definition of Done (section 4).

- [ ] **D-12** `🎨 Frontend` 🟡 **Clean-up** ⏱ 0.5 h ⏳ C-6, H-6, S-6
  - Delete `shared/ui/ComingSoon.tsx` and everything that used it. Update the file map in `README.md`, section 7.

- [ ] **D-13** `🎨 Frontend` ⚪ **UI refresh** ⏱ 2 h
  - Polish `shared/theme/`: same concept, cleaner look. Only after everything else is done.

---

## 6. Chanrat: Game 1, Treasure Hunt (Grover)

📁 `frontend/src/games/grover/` · Total ⏱ about 15 h

### Saturday

- [ ] **C-1** `🎨 Frontend` 🔴 **Grover simulation** (port) ⏱ 1.5 h
  - **File:** `sim/grover.ts` · old: `sim/grover.ts`
  - **What:** the state vector of 2^n amplitudes. "wake" = equal superposition, "flip" = oracle marks the target, "mirror" = inversion about the mean. Also the noisy version (`noisyLayer`, `simulateNoisyMeasure`).
  - **Change:** import noise and random helpers from `shared/sim/` (D-1, D-3).
  - **Add:** a **quantum run** function (section 2.3): optimal rounds → measure → answer + steps.
  - **Done when:** chance of success after k rounds equals sin²((2k+1)θ).

- [ ] **C-2** `🎨 Frontend` 🔴 **Grover tests** (port) ⏱ 1 h
  - **File:** `sim/grover.test.ts` · old: `sim/grover.test.ts`
  - **Test:** formula = simulation for n = 6, 7, 10; amplitudes stay normalised; at n = 7 with optimal rounds the success chance is above 99%.

- [ ] **C-3** `🎨 Frontend` 🔴 **Classical bot** (new) ⏱ 1 h
  - **File:** `sim/bot.ts` (+ `sim/bot.test.ts`)
  - **What:** checks chests one by one in a random order until it finds the treasure. Steps = chests checked.
  - **Done when:** always finds the treasure; never more than N steps; average over 1,000 games is close to N/2 (old `cost.ts` → `normalHunterAvg`).

- [ ] **C-4** `🎨 Frontend` 🔴 **Game state** (port and adapt) ⏱ 3 h
  - **File:** `store.ts` · old: `store/grover.ts`
  - **Keep:** the Learn / Watch / Sandbox logic (it becomes "Practice").
  - **Replace:** the old Hunt mode, rival and tide timer → a **match**: store the `GameSettings`, a hidden target, count the user's chest openings, and at the end call the bot run + quantum run and `match.ts`.
  - **Done when:** a full match can be played in the store alone (testable without the screen).

- [ ] **C-5** `🎨 Frontend` 🔴 **Components** (port) ⏱ 2 h
  - **Folder:** `components/` · old: `games/grover/Board.tsx`, `ArrowView.tsx`, `CoachCard.tsx`, `RoundsPopup.tsx`
  - **Change:** fix imports; use `shared/theme` variables, no hard-coded colours.
  - **Done when:** the board shows 2^n chests correctly for n = 6 and n = 10.

- [ ] **C-6** `🎨 Frontend` 🔴 **Game page** (port and adapt) ⏱ 3 h ⏳ D-1, D-4, D-8
  - **File:** `GroverGame.tsx` · old: `games/grover/GroverGame.tsx`
  - **Flow:** Intro → GameSetup → Play → Result. Practice button → old Learn/Watch/Sandbox.
  - **Match types:** You vs Quantum (player opens chests, then the quantum result is revealed), Bot vs Quantum (player watches both run, step by step).
  - **Noise:** the chosen noise is applied to the quantum run.
  - **Done when:** both match types playable at 6, 7 and 10 qubits, with and without noise.

- [ ] **C-7** `🎨 Frontend` 🔴 **Show result and save** (new) ⏱ 1 h ⏳ D-6
  - **What:** at the end show `ResultModal` with the match result, and save it with `addResult()`.
  - **Done when:** the result shows the right steps for each side; Play again starts a new match.

### Sunday

- [ ] **C-8** `🎨 Frontend` 🟡 **You vs Bot vs Quantum** (new) ⏱ 1.5 h
  - **What:** the player plays first, then bot and quantum results are revealed (take turns).
  - **Done when:** the result screen shows all 3 columns and the right winner.

- [ ] **C-9** `🎨 Frontend` 🟡 **Browser test** (new) ⏱ 1.5 h
  - **File:** `frontend/e2e/smoke.spec.ts`
  - **Test:** for each match type: open `/game1`, choose settings, play to the result screen, no console errors, buttons visible at 1280×800.

---

## 7. Chhenghab: Game 2, Secret Code (Bernstein-Vazirani) + Compare board

📁 `frontend/src/games/bv/` · Total ⏱ about 15 h
💡 BV is **new** in the frontend, but the old **backend** has working BV logic to read:
`backend/engine/numpy_sim.py` → `run_bv`, `backend/engine/classical.py` → `bv_bot`, `backend/engine/circuits.py` → `bv_circuit`.

### Saturday

- [ ] **H-1** `🎨 Frontend` 🔴 **BV simulation** (new) ⏱ 2 h
  - **File:** `sim/bv.ts`
  - **What:** a hidden n-bit secret s. The "black box" answers f(x) = s·x mod 2 (count the bits where both x and s are 1; odd → 1, even → 0).
  - **Quantum steps:** start with all qubits 0 → Hadamard on all → **one** query (phase flip on every basis state x where f(x) = 1) → Hadamard on all → measure → the result is s.
  - **Hint:** Hadamard on all n qubits can be done on the 2^n amplitude array; the old `grover.ts` "wake" step and the backend `run_bv` show how.
  - **Noise:** after each layer, apply the shared noise (D-1) to each qubit; readout noise flips bits of the answer.
  - **Add:** a **quantum run** function (section 2.3): answer + steps (always 1 query).
  - **Done when:** with no noise, always returns s, for every secret at n = 6 and some at n = 10.

- [ ] **H-2** `🎨 Frontend` 🔴 **BV tests** (new) ⏱ 1 h
  - **File:** `sim/bv.test.ts`
  - **Test:** recovers s for all 64 secrets at n = 6; uses 1 query; the state stays normalised; with noise strength 0.1 the success rate drops below 100%.

- [ ] **H-3** `🎨 Frontend` 🔴 **Classical bot** (new) ⏱ 1 h
  - **File:** `sim/bot.ts` (+ `sim/bot.test.ts`)
  - **What:** asks with x = 100…0, then 010…0, … (one bit set each time). Each answer reveals one bit of s. Steps = queries.
  - **Done when:** always finds s using exactly n queries.

- [ ] **H-4** `🎨 Frontend` 🔴 **Game state** (new) ⏱ 2.5 h
  - **File:** `store.ts` (look at the Grover store for the pattern)
  - **Holds:** `GameSettings`, the hidden secret, the player's questions and answers, user query count, and at the end the bot run + quantum run + `match.ts`.
  - **Done when:** a full match can be played in the store alone.

- [ ] **H-5** `🎨 Frontend` 🔴 **Components** (new) ⏱ 3 h
  - **Folder:** `components/` (create it)
  - **Build:** `SecretCode` (n hidden bits, revealed one by one), `QueryPanel` (player toggles n bits to make a question x and presses Ask; shows the 0/1 answer), `QueryLog` (list of questions and answers so far).
  - **Done when:** works at n = 6 and n = 10 and fits on 1280×800.

- [ ] **H-6** `🎨 Frontend` 🔴 **Game page** (new) ⏱ 2 h ⏳ D-1, D-4, D-8
  - **File:** `BvGame.tsx` (replace `ComingSoon`)
  - **Flow:** Intro → GameSetup → Play → Result.
  - **Match types:** You vs Quantum (player asks questions and types the secret, then the quantum result is revealed), Bot vs Quantum (watch both).
  - **Done when:** both match types playable at 6, 7 and 10 qubits, with and without noise.

- [ ] **H-7** `🎨 Frontend` 🔴 **Show result and save** (new) ⏱ 1 h ⏳ D-6
  - Same as C-7, for BV.

### Sunday

- [ ] **H-8** `🎨 Frontend` 🟡 **You vs Bot vs Quantum** (new) ⏱ 1.5 h
  - Same as C-8, for BV.

- [ ] **H-9** `🎨 Frontend` 🟡 **Compare board** (port and adapt) ⏱ 2 h ⏳ D-10
  - **Files:** `frontend/src/pages/compare/CompareBoard.tsx`, `compare.css` · old: `compare/CompareBoard.tsx`, `theme/compare.css`
  - **Shows:** (1) the cost table: classical vs quantum steps as n grows (6 to 10) for all 3 games, using `cost.ts`; (2) the player's saved results, grouped by game and match type, with ideal vs noisy.
  - **Done when:** results from all 3 games appear; empty state looks fine.

---

## 8. Seavthean: Game 3, Melody Detective (QFT) + voice

📁 `frontend/src/games/qft/` · Total ⏱ about 16 h (voice S-9/S-10 can be dropped if time runs out)

### Saturday

- [ ] **S-1** `🎨 Frontend` 🔴 **QFT simulation** (port) ⏱ 1.5 h
  - **File:** `sim/qft.ts` · old: `sim/qft.ts`
  - **What:** a complex state vector. A "tune" (a few notes) becomes the input amplitudes; the QFT is applied layer by layer (H, controlled-phase, SWAP); measuring gives a note.
  - **Change:** import noise and random helpers from `shared/sim/`. Replace the old "storm"/"hiss" noise with the shared `NoiseSettings` (D-1); keep hiss only if needed for the story.
  - **Add:** a **quantum run** function (section 2.3): answer (the notes found) + steps (gate count).
  - **Done when:** the QFT of a tune gives peaks at the tune's notes.

- [ ] **S-2** `🎨 Frontend` 🔴 **QFT tests** (port) ⏱ 1 h
  - **File:** `sim/qft.test.ts` · old: `sim/qft.test.ts`
  - **Test:** QFT output equals the DFT for n = 6 and 7; the state stays normalised; gate count matches the formula.

- [ ] **S-3** `🎨 Frontend` 🔴 **Classical bots: DFT and FFT** (new) ⏱ 1.5 h
  - **File:** `sim/bot.ts` (+ `sim/bot.test.ts`)
  - **What:** DFT: for each of N frequencies, sum over N samples (counts N² steps). FFT: the radix-2 split (counts about N·log₂N steps). Both return the strongest notes.
  - **Done when:** DFT and FFT find the same notes; DFT steps = N²; FFT steps = N·log₂N (old `cost.ts` → `dftCost`, `fftCost`).

- [ ] **S-4** `🎨 Frontend` 🔴 **Game state** (port and adapt) ⏱ 3 h
  - **File:** `store.ts` · old: `store/qft.ts`
  - **Keep:** the story stages (they become "Practice").
  - **Replace:** the old optional DFT/FFT buttons → a **match** with `GameSettings`, a hidden tune, the user's guesses, and at the end bot + quantum runs + `match.ts`.
  - **Done when:** a full match can be played in the store alone.

- [ ] **S-5** `🎨 Frontend` 🔴 **Components** (port) ⏱ 2 h
  - **Folder:** `components/` · old: `games/qft/Waveform.tsx`, `Spectrum.tsx`, `Layers.tsx`
  - **Done when:** waveform, spectrum and layers display correctly at n = 6 and n = 10.

- [ ] **S-6** `🎨 Frontend` 🔴 **Game page** (port and adapt) ⏱ 3 h ⏳ D-1, D-4, D-8
  - **File:** `QftGame.tsx` · old: `games/qft/QftGame.tsx`
  - **Flow:** Intro → GameSetup → Play → Result. Practice → old story stages.
  - **Match types:** You vs Quantum (player listens and picks the notes on the spectrum, then the quantum result is revealed), Bot vs Quantum (watch the bot's steps vs QFT layers).
  - **Done when:** both match types playable at 6, 7 and 10 qubits, with and without noise.

- [ ] **S-7** `🎨 Frontend` 🔴 **Show result and save** (new) ⏱ 1 h ⏳ D-6
  - Same as C-7, for QFT.

### Sunday

- [ ] **S-8** `🎨 Frontend` 🟡 **You vs Bot vs Quantum** (new) ⏱ 1.5 h
  - Same as C-8, for QFT.

- [ ] **S-9** `🎨 Frontend` 🟡 **Voice recorder** (new) ⏱ 2 h
  - **File:** `components/VoiceRecorder.tsx`
  - **What:** Record / Stop / Replay using the browser microphone (`getUserMedia`, `MediaRecorder` or `AudioContext`).
  - **Must handle:** permission denied, no microphone (show a friendly message, the game still works with built-in tunes).
  - **Show on screen:** "Your recording stays in your browser. Nothing is uploaded."
  - **Done when:** recording and replay work in Chrome on `localhost`.

- [ ] **S-10** `🎨 Frontend` 🟡 **Voice → game signal** (new) ⏱ 2 h
  - **File:** `sim/voice.ts` (+ `sim/voice.test.ts`)
  - **Steps:** take a short stable window (about 0.2 s) → apply a Hann window → resample to N = 2^n points → normalise to length 1 → use it as the tune.
  - **Show on screen:** coarse resolution, voices have harmonics (several peaks), loading data into a quantum state is not free on real hardware.
  - **Done when:** a test with a pure sine wave gives one clear peak at the right frequency.

---

## 9. Poly: Backend + Qiskit

📁 `backend/app/` · Total ⏱ about 15 h
💡 The old backend already works for all 3 games: most of Saturday is porting.
Old imports look like `from engine import ...` → change to `from app.engine import ...`.

### Saturday

- [ ] **P-1** `⚙️ Backend` 🔴 **NumPy simulator** (port) ⏱ 1 h
  - **File:** `engine/numpy_sim.py` · old: `backend/engine/numpy_sim.py`
  - **Done when:** `run_grover`, `run_bv`, `run_qft` work for 6 to 10 qubits.

- [ ] **P-2** `⚙️ Backend` 🔴 **Qiskit circuits** (port) ⏱ 1 h
  - **File:** `engine/circuits.py` · old: same
  - **Done when:** `grover_circuit`, `bv_circuit`, `qft_circuit` build for 6 to 10 qubits.

- [ ] **P-3** `⚙️ Backend` 🔴 **Aer runner** (port) ⏱ 0.5 h
  - **File:** `engine/qiskit_sim.py` · old: same
  - **Done when:** running a circuit returns counts for the given number of shots.

- [ ] **P-4** `⚙️ Backend` 🔴 **Classical solvers** (port) ⏱ 0.5 h
  - **File:** `engine/classical.py` · old: same
  - **Done when:** Grover bot, BV bot, DFT/FFT step counts match the frontend formulas (section 0).

- [ ] **P-5** `⚙️ Backend` 🔴 **API endpoints** (port and adapt) ⏱ 3 h
  - **Files:** `api/grover.py`, `api/bv.py`, `api/qft.py`, `schemas.py` · old: `backend/api/*.py`
  - **Change:** use the request models already in `schemas.py` (6 to 10 qubits, `NoiseSettings`); keep the routes thin and put logic in `engine/`.
  - **Done when:** each endpoint returns real results instead of 501 (try it at `http://localhost:8000/docs`); update `tests/test_api.py` (it currently expects 501).

- [ ] **P-6** `🎨 Frontend` 🔴 **Qiskit export** (port + new) ⏱ 2.5 h
  - **File:** `frontend/src/shared/sim/qiskitExport.ts` · old: `sim/qiskitExport.ts` (`groverCode`, `qftCode`)
  - **What:** turns the game's settings into a Qiskit Python program the player can copy.
  - **New:** `bvCode` for Bernstein-Vazirani; include the chosen noise model in the exported code.
  - **Done when:** the exported code for each game runs in Python without errors (test with the backend venv).

- [ ] **P-7** `⚙️ Backend` 🔴 **Noise models** (new) ⏱ 2.5 h
  - **File:** `engine/noise.py` · old one uses presets (low/medium/high): replace them.
  - **What:** the same 5 types × 3 strengths as the frontend, as Qiskit Aer noise models:
    bit flip → X error, phase flip → Z error, depolarizing → depolarizing error, readout → readout error, none → no model.
  - **Done when:** each type changes the counts in the expected way (e.g. readout only affects measurement).

### Sunday

- [ ] **P-8** `⚙️ Backend` 🟡 **Tests** (port + new) ⏱ 2 h
  - **Files:** `tests/test_numpy_sim.py`, `tests/test_algorithms.py`, `tests/test_vs_qiskit.py`, `tests/test_api.py`
  - **Test:** Grover success = sin²((2k+1)θ); BV returns s; QFT = DFT; NumPy and Qiskit give the same probabilities (no noise); every endpoint returns 200 for valid input and 422 for 5 or 11 qubits.

- [ ] **P-9** `⚙️ Backend` 🟡 **Cross-check** (port) ⏱ 2 h
  - **File:** `frontend/scripts/check_qiskit.py` (+ the old `sim/exportCases.test.ts`) · old: same
  - **What:** runs the exported Qiskit code in Aer and compares with the browser simulator.
  - **Done when:** ideal cases agree (difference < 1e-9); noisy cases agree within a few percent; write the numbers in `docs/validation.md`.

- [ ] **P-10** `⚙️ Backend` ⚪ **Device noise presets** (new) ⏱ 2 h
  - Use `qiskit-ibm-runtime` fake backends for a "real device" option. Only if everything else is done.

---

## 10. Sunday afternoon: testing and release (everyone)

- [ ] **Q-1** 🔴 **Test matrix** (Sun 13–16)
  Each person tests the games they **didn't** build. Tick each cell; report bugs in the chat with steps to reproduce.

  | Tester | Grover | BV | QFT |
  |---|---|---|---|
  | Darong | ✔ | ✔ | ✔ |
  | Chanrat | – | ✔ | ✔ |
  | Chhenghab | ✔ | – | ✔ |
  | Seavthean | ✔ | ✔ | – |
  | Poly | ✔ | ✔ | ✔ + backend `/docs` |

  For each game, check: 3 match types · 6 and 10 qubits · noise none and depolarizing 10% · result saved on Compare board · no console errors · fits on 1280×800.

- [ ] **Q-2** 🔴 **Release** (Sun 16:00, Darong)
  - [ ] All pull requests merged; `main` builds; all tests pass
  - [ ] `README.md` file map statuses updated
  - [ ] Fresh clone + README setup works on one teammate's laptop
  - [ ] Tag the release: `v1.0`

---

## 11. Risks and backup plans

| Risk | Backup plan |
|---|---|
| Darong's shared files (D-1, D-4, D-6) are late | Game owners keep working on `sim/` and `bot.ts`, which need nothing from Darong. Darong merges D-1 and D-4 before D-6. |
| A game isn't playable by Sat 22:00 | Sunday: drop that game's 🟡 tasks; a free member helps on 🔴 tasks. |
| Voice input (S-9, S-10) doesn't work | Drop it; built-in tunes are enough. |
| You vs Bot vs Quantum is too hard | Ship with 2 match types; it is 🟡. |
| Merge conflicts | Only edit your own folder. Shared files go through Darong. Pull `main` before every new branch. |
| Someone is stuck | Ask in the chat after 30 minutes. Don't wait until the next check-in. |
| 10 qubits is slow in a game | Measure it; if slow, reduce the success-rate runs (100 → 30) for n ≥ 9. |

---

## 12. Git workflow

1. `git checkout main` → `git pull`
2. `git checkout -b <id>-<short-name>` e.g. `C-1-grover-sim`
3. Commit small steps with short messages, e.g. `Add Grover bot with step counter`
4. `git push -u origin <branch>` → open a pull request → title starts with the task ID
5. Darong (or any teammate) reviews against the Definition of Done (section 4) → merge
6. Never push directly to `main`. Never edit another member's game folder.
