# Backlog · Quantum Playground

**Deadline:** Sunday, Nov 29 · **Spec:** [`docs/requirements.md`](docs/requirements.md) (the source of truth)

> **Core principle:** the **user controls** the algorithm, the **backend builds and runs the real Qiskit circuit**
> on Qiskit Aer, and the **frontend only visualizes** the returned results.

**How to read a task**

```
- [ ] **P-3** 🔴 ⚙️ Backend · Owner: Poly · ⏳ P-2 · ⏱ 3 h · ⬜
      Description …
      ✔ Done when: …
```

| Symbol | Meaning |
|---|---|
| 🔴 / 🟡 / ⚪ | Must (Saturday) / Should (Sunday) / Nice (if time) |
| 🎨 Frontend / ⚙️ Backend / 🔀 Both | React + TypeScript in `frontend/` / Python + Qiskit in `backend/` / both |
| ⏳ | depends on these tasks (or contracts in section 1) |
| ✅ Done · 🔄 Partial · ⬜ To do | status: only ✅ when every "Done when" point is true **and** merged into `main` |
| (port) | adapt code from the old repo `KuyPoly/Quantum-Playground`, branch `feat/frontend-games` |

---

## 0. Already done (base project, on `main`)

- [x] **B-1** ✅ Project setup: Vite + React + TypeScript frontend, FastAPI backend, venv, dependencies, configs
- [x] **B-2** ✅ Router (`/`, `/game1`, `/game2`, `/game3`, `/compare`), `Shell`, `Link`, Home page with backend status
- [x] **B-3** ✅ `GameSetup` with `MatchSelect` and `QubitPicker` (its noise part is outdated, see D-1)
- [x] **B-4** ✅ Profile store (XP, rank, results in `localStorage`)
- [x] **B-5** ✅ API client `shared/api/client.ts` + Vite `/api` proxy to the backend
- [x] **B-6** ✅ `shared/sim/rng.ts` + tests (seeded random numbers; used to pick hidden values)
- [x] **B-7** ✅ Backend: `/api/health`, placeholder `/api/grover|bv|qft` (return 501), base request schemas, tests
- [x] **B-8** ✅ README setup guide and empty starter files

---

## 1. Contracts (agree these first, Saturday 10:00)

Everyone builds against these. Change them only by agreement in the group chat.

### 1.1 Frontend ↔ backend (owner: **Poly**, with the game owners)
The request/response format in `docs/requirements.md` section 6.
Each game owner agrees their game-specific fields (`target` / `secret` / `tune`, `meta`) with Poly.

### 1.2 Game circuit module ↔ executor (owner: **Poly**; used by Chanrat, Chhenghab, Seavthean)
Each game has one backend module, `backend/app/engine/<game>.py`, that provides:

| Function | Does |
|---|---|
| prepare(n, hidden) | the starting circuit (e.g. superposition, the tune's state). **Never counted or noised.** |
| apply(op, n, hidden) | the circuit fragment for one user operation; **rejects** unknown operations |
| is_correct(bitstring, hidden) | whether a measured result is the right answer |
| meta(n, hidden) | game facts for the UI (e.g. Grover optimal rounds, θ) |

The executor (`engine/qiskit_sim.py`, Poly) joins `prepare` + one fragment per operation, records **ideal
probabilities after each operation**, then measures with shots (ideal and noisy).

### 1.3 Noise ↔ executor (owner: **Darong**)
`backend/app/engine/noise.py` turns the request's `noise` field into a Qiskit Aer `NoiseModel` (or none for Ideal)
plus a description of the profile, channels and parameters used (returned to the frontend).

### 1.4 Frontend shared pieces (owner: **Darong**)
`shared/api/run.ts` (send operations, get results), `shared/sim/match.ts` (who plays, winner), `ResultModal` props.

---

## 2. Darong (Member 1): shared frontend + noise

### Saturday
- [ ] **D-1** 🔴 🎨 Frontend · Owner: Darong · ⏱ 1.5 h · 🔄 Partial (old `NoiseSelect` exists)
      Noise setting on the setup screen: **profile** (Ideal / Low-noise / Noisy / Custom); in Custom, pick channels
      (bit flip, phase flip, depolarizing, readout) each at low or high, with a one-line explanation of each.
      Update `NoiseSettings` in `shared/types.ts` (`QUBITS.min = 7` is already done ✅).
      ✔ Done when: all 4 profiles selectable; Custom allows any combination; labelled "illustrative device profiles".
- [ ] **D-2** 🔴 🎨 Frontend · Owner: Darong · ⏳ 1.1 · ⏱ 1.5 h · ⬜
      `shared/api/run.ts`: send `{n_qubits, ops, hidden value, noise, shots}` to `/api/<game>`, return the typed response.
      Ignore out-of-date responses when the user clicks quickly. Clear "backend offline" error.
      ✔ Done when: used by one game end to end; backend off shows "Start the backend to play".
- [ ] **D-3** 🔴 🎨 Frontend · Owner: Darong · ⏱ 2.5 h · ⬜
      `shared/sim/match.ts` + tests: competitors for each match type; winner rule (fewest steps among correct,
      tie → quantum, nobody correct → none); build the match result from the user's steps + the backend response.
      No quantum maths here.
      ✔ Done when: Vitest covers all 3 match types and every winner case.
- [ ] **D-4** 🔴 🎨 Frontend · Owner: Darong · ⏳ D-3 · ⏱ 2 h · ⬜
      `shared/ui/ResultModal.tsx`: winner, a column per competitor (steps, correct), quantum success rate
      (ideal, and noisy when noise is on), Play again / Back to setup.
      ✔ Done when: works with 2 and 3 competitors, noise on and off; fits 1280×800.
- [ ] **D-5** 🔴 ⚙️ Backend · Owner: Darong · ⏳ 1.3 · ⏱ 2.5 h · ⬜
      `backend/app/engine/noise.py`: build an Aer `NoiseModel` from a profile or custom channels:
      bit flip = Pauli X, phase flip = Pauli Z, depolarizing = `depolarizing_error` (1- and 2-qubit),
      readout = `ReadoutError` on measurements only. Different rates for 1-qubit gates, 2-qubit gates and readout
      (requirements 5.3). All parameters in one config. Return the config used.
      ✔ Done when: Ideal returns no model; every channel and any combination can be built.
- [ ] **D-6** 🔴 ⚙️ Backend · Owner: Darong · ⏳ D-5, P-3 · ⏱ 1.5 h · ⬜
      `backend/tests/test_noise.py`: Ideal = no change; each channel changes results as expected; readout changes
      counts but not the state; combined channels work; Noisy hurts more than Low-noise.
      ✔ Done when: `pytest` passes.

### Sunday
- [ ] **D-7** 🟡 🎨 Frontend · Owner: Darong · ⏳ D-4, P-4 · ⏱ 1 h · ⬜
      Result screen: **ideal vs noisy** success rate side by side for the same circuit + what each chosen channel did.
- [ ] **D-8** 🟡 🎨 Frontend · Owner: Darong · ⏳ P-8 · ⏱ 2.5 h · ⬜
      Compare → **Noise tab** (`pages/compare/NoiseTab.tsx`): pick algorithm, n (7/8), channel → plot success vs
      error rate from `/api/noise` (log x axis), ideal line, gate count. No hardcoded curves.
- [ ] **D-9** 🟡 🎨 Frontend · Owner: Darong · ⏱ 1 h · 🔄 Partial (store exists)
      Profile: XP rules + ranks from the old repo; saved results use the match result format.
- [ ] **D-10** 🟡 🔀 Both · Owner: Darong · ⏱ 2 h (both days) · ⬜
      Review and merge pull requests within 1 hour; keep `main` building.
- [ ] **D-11** 🟡 🎨 Frontend · Owner: Darong · ⏳ C-6, H-5, S-5 · ⏱ 0.5 h · ⬜
      Clean-up: delete obsolete frontend files (`shared/ui/ComingSoon.tsx`, `shared/sim/noise.ts`,
      `shared/sim/qiskitExport.ts`, `games/*/sim/` browser simulators and bots); update the README file map.
- [ ] **D-12** ⚪ 🎨 Frontend · Owner: Darong · ⏱ 2 h · ⬜ UI refresh (same concept).
- [ ] **D-13** ⚪ 🔀 Both · Owner: Darong · ⏳ D-5, P-3 · ⏱ 2 h · ⬜ (after the Dec 3 presentation)
      Real-device noise profile from an IBM **fake backend** (e.g. `FakeBrisbane` from `qiskit_ibm_runtime.fake_provider`):
      `NoiseModel.from_backend(device)` uses real calibration data (gate errors, readout, T1/T2). Add
      `qiskit-ibm-runtime` to `requirements.txt`; add a profile (e.g. `ibm-brisbane`) in `noise.py` and the frontend
      profile list; for this profile the executor transpiles with `transpile(circuit, device)` (device gates + qubit
      wiring) instead of `['u','cx']`. Still runs locally on Aer, free and offline.
      ✔ Done when: the profile is selectable; Grover, BV and QFT run at n = 7 with it; a `test_noise.py` test checks the
      model is built and lowers the success rate vs Ideal; the result screen labels it "real IBM calibration data".

---

## 3. Chanrat (Member 2): Treasure Hunt (Grover) + shared UI

### Saturday
- [ ] **C-1** 🔴 🎨 Frontend · Owner: Chanrat · ⏱ 3 h · ⬜ (port)
      Shared UI used by all games: `CircuitView`, `Stepper`, `Intro`, `Menu`, `Lamp`, `format.ts`, `audio.ts`,
      and `shared/sim/circuit.ts` (drawing model only, no simulation). **Do first: the other games need them.**
      ✔ Done when: each renders without errors; Intro has **Start match** and **Learn** buttons.
- [ ] **C-2** 🔴 ⚙️ Backend · Owner: Chanrat · ⏳ 1.2 · ⏱ 1.5 h · ⬜
      `backend/app/engine/grover.py` (contract 1.2): prepare = H on all; ops `oracle` (phase flip on the target),
      `diffuser` (inversion about the mean), `measure`; is_correct = target; meta = optimal rounds, θ.
- [ ] **C-3** 🔴 ⚙️ Backend · Owner: Chanrat · ⏳ C-2, P-3 · ⏱ 1.5 h · ⬜
      `backend/tests/test_grover.py`: oracle flips only the target's sign; diffuser = inversion about the mean;
      P(k) = sin²((2k+1)θ) for k = 0 … 2 × optimal; **overshooting** after the optimal k.
- [ ] **C-4** 🔴 🎨 Frontend · Owner: Chanrat · ⏳ D-2, C-1 · ⏱ 3 h · ⬜ (port UI)
      Game page + store: **Oracle / Diffuser / Measure / Undo / Reset**; each click sends the full op list (D-2) and
      **animates the returned probabilities** on the chest board (`Board`, `ArrowView`, `CoachCard`, `RoundsPopup`).
      Learn mode: user picks the target. Match: target hidden.
      ✔ Done when: too few / optimal / too many rounds visibly change the target's probability at n = 7–10.
- [ ] **C-5** 🔴 🎨 Frontend · Owner: Chanrat · ⏳ C-4, D-3 · ⏱ 1.5 h · ⬜
      Matches: You vs Quantum (user opens chests, steps counted) and Bot vs Quantum (bot result from the response).
- [ ] **C-6** 🔴 🎨 Frontend · Owner: Chanrat · ⏳ C-5, D-4 · ⏱ 1 h · ⬜ Show `ResultModal`, save with `addResult()`.

### Sunday
- [ ] **C-7** 🟡 🎨 Frontend · Owner: Chanrat · ⏱ 1 h · ⬜ You vs Bot vs Quantum (take turns).
- [ ] **C-8** 🟡 🎨 Frontend · Owner: Chanrat · ⏳ Q-1 · ⏱ 1.5 h · ⬜
      E2E: play Grover in each match type to the result screen, backend running, no console errors.

---

## 4. Chhenghab (Member 3): Secret Code (BV) + Compare board

### Saturday
- [ ] **H-1** 🔴 ⚙️ Backend · Owner: Chhenghab · ⏳ 1.2 · ⏱ 1.5 h · ⬜
      `backend/app/engine/bv.py` (contract 1.2): n qubits + 1 ancilla prepared in |−⟩; ops `h_all`, `oracle`
      (CNOT from each qubit whose secret bit is 1 to the ancilla), `measure`; is_correct = secret.
      Wrong orders are allowed and simply give wrong results.
- [ ] **H-2** 🔴 ⚙️ Backend · Owner: Chhenghab · ⏳ H-1, P-3 · ⏱ 1 h · ⬜
      `backend/tests/test_bv.py`: `h_all → oracle → h_all` recovers many secrets at n = 7 and 10 with 1 query;
      wrong orders don't.
- [ ] **H-3** 🔴 🎨 Frontend · Owner: Chhenghab · ⏳ D-2, C-1 · ⏱ 4 h · ⬜ (new)
      Game page + store + `games/bv/components/`: **H all / Oracle / Measure / Undo / Reset**; circuit view;
      probability chart from the response; secret display (hidden in a match, choosable in Learn).
      Explain why a wrong order fails.
- [ ] **H-4** 🔴 🎨 Frontend · Owner: Chhenghab · ⏳ H-3, D-3 · ⏱ 2 h · ⬜
      Matches: You vs Quantum (user asks yes/no questions with chosen bits, counts queries, types the secret) and
      Bot vs Quantum.
- [ ] **H-5** 🔴 🎨 Frontend · Owner: Chhenghab · ⏳ H-4, D-4 · ⏱ 1 h · ⬜ Show `ResultModal`, save with `addResult()`.

### Sunday
- [ ] **H-6** 🟡 🎨 Frontend · Owner: Chhenghab · ⏱ 1 h · ⬜ You vs Bot vs Quantum.
- [ ] **H-7** 🟡 🎨 Frontend · Owner: Chhenghab · ⏳ D-9 · ⏱ 2 h · 🔄 Partial (basic results table exists) (port)
      Compare board: cost table (classical vs quantum steps, n = 7–10) + saved results by game and match type,
      ideal vs noisy. Leave a slot for Darong's Noise tab (D-8).
- [ ] **H-8** 🟡 🎨 Frontend · Owner: Chhenghab · ⏳ Q-1 · ⏱ 1 h · ⬜ E2E for BV and the Compare board.

---

## 5. Seavthean (Member 4): Melody Detective (QFT) + voice

### Saturday
- [ ] **S-1** 🔴 ⚙️ Backend · Owner: Seavthean · ⏳ 1.2 · ⏱ 2 h · ⬜
      `backend/app/engine/qft.py` (contract 1.2): prepare = the tune's state (from notes or voice samples,
      normalised); ops `qft_layer` (next layer: H on one qubit + its controlled-phase gates), `swap` (final swaps),
      `measure`; is_correct = measured note is one of the tune's notes.
- [ ] **S-2** 🔴 ⚙️ Backend · Owner: Seavthean · ⏳ S-1, P-3 · ⏱ 1.5 h · ⬜
      `backend/tests/test_qft.py`: all layers + swaps = DFT (NumPy) for several inputs at n = 7 and 8; partial layers
      match the partial transform; gate count as expected.
- [ ] **S-3** 🔴 🎨 Frontend · Owner: Seavthean · ⏳ D-2, C-1 · ⏱ 3 h · ⬜ (port UI)
      Game page + store: **Next layer / Swap / Measure / Undo / Reset**; `Waveform`, `Spectrum`, `Layers` (ported)
      draw the response's probabilities; built-in tunes.
- [ ] **S-4** 🔴 🎨 Frontend · Owner: Seavthean · ⏳ S-3, D-3 · ⏱ 1.5 h · ⬜
      Matches: You vs Quantum (user picks notes on the spectrum, counts guesses) and Bot vs Quantum (DFT/FFT steps
      from the response).
- [ ] **S-5** 🔴 🎨 Frontend · Owner: Seavthean · ⏳ S-4, D-4 · ⏱ 1 h · ⬜ Show `ResultModal`, save with `addResult()`.

### Sunday
- [ ] **S-6** 🟡 🎨 Frontend · Owner: Seavthean · ⏱ 1 h · ⬜ You vs Bot vs Quantum.
- [ ] **S-7** 🟡 🎨 Frontend · Owner: Seavthean · ⏱ 2 h · ⬜
      `components/VoiceRecorder.tsx`: record / stop / replay; handle no microphone and permission denied;
      "your recording stays in your browser".
- [ ] **S-8** 🟡 🎨 Frontend · Owner: Seavthean · ⏳ S-7 · ⏱ 1.5 h · ⬜
      Voice → samples: short window, Hann window, resample to N = 2^n, send as the tune (the backend loads it into
      the state). Show the honest limits (coarse resolution, harmonics, state loading is not free on real hardware).
- [ ] **S-9** 🟡 🎨 Frontend · Owner: Seavthean · ⏳ Q-1 · ⏱ 1 h · ⬜ E2E for QFT with a built-in tune.

---

## 6. Poly (Member 5): backend core, API, validation

### Saturday
- [ ] **P-1** 🔴 ⚙️ Backend · Owner: Poly · ⏱ 1.5 h · 🔄 Partial (base schemas exist)
      `schemas.py`: request/response models from requirements section 6 (ops list, hidden value, noise, shots);
      max ops per game (`MIN_QUBITS = 7` is already done ✅). Post contract 1.1 in the group chat.
- [ ] **P-2** 🔴 ⚙️ Backend · Owner: Poly · ⏱ 1 h · ⬜
      Post contract 1.2 (the 4 functions each game module provides) with a tiny example module others can copy.
- [ ] **P-3** 🔴 ⚙️ Backend · Owner: Poly · ⏳ P-2 · ⏱ 3 h · ⬜
      Executor `engine/qiskit_sim.py`: join prepare + fragments; **ideal probabilities after each operation**
      (statevector, n ≤ 10); final measurement with shots, ideal and with the noise model (D-5);
      success rate = correct shots ÷ shots; circuit info (depth, gate counts).
      ✔ Done when: one request gives per-step probabilities + ideal and noisy counts for a test module.
- [ ] **P-4** 🔴 ⚙️ Backend · Owner: Poly · ⏳ P-1, P-3, C-2, H-1, S-1 · ⏱ 2 h · 🔄 Partial (routes return 501)
      API routes `/api/grover`, `/api/bv`, `/api/qft`: validate, call the game module + executor + classical
      competitor, return the response. Unknown ops / too many ops / bad qubits → 422.
- [ ] **P-5** 🔴 ⚙️ Backend · Owner: Poly · ⏱ 1.5 h · ⬜ (port)
      `engine/classical.py` + tests: linear search (steps ≤ N, average ≈ N/2), BV classical (n queries),
      DFT (N² steps) and FFT (N·log₂N), each returning answer + steps.
- [ ] **P-6** 🔴 ⚙️ Backend · Owner: Poly · ⏱ 1 h · ⬜ (port)
      `engine/numpy_sim.py`: NumPy reference for Grover, BV, QFT (tests only, never served to the UI).

### Sunday
- [ ] **P-7** 🟡 ⚙️ Backend · Owner: Poly · ⏳ P-3, P-6 · ⏱ 1.5 h · ⬜
      Cross-validation `tests/test_vs_numpy.py`: Qiskit ideal = NumPy reference (difference < 1e-9) for all games;
      counts within sampling tolerance. Write results in `docs/validation.md`.
- [ ] **P-8** 🟡 ⚙️ Backend · Owner: Poly · ⏳ D-5 · ⏱ 2.5 h · ⬜
      `GET /api/noise` (requirements 5.5): transpile to `['cx','u']` at level 0, density matrix, 13 error rates,
      **cache** per (alg, n, channel); reference-value test at n = 6 (±2 points).
- [ ] **P-9** 🟡 ⚙️ Backend · Owner: Poly · ⏳ P-4 · ⏱ 1 h · 🔄 Partial
      API tests: valid → 200; qubits 6 / 11 → 422; unknown op → 422; too many ops → 422.
- [ ] **P-10** 🟡 ⚙️ Backend · Owner: Poly · ⏱ 0.5 h · ⬜
      Remove obsolete backend stubs (`engine/circuits.py`, `tests/test_vs_qiskit.py`, `tests/test_algorithms.py`)
      once the per-game modules and tests exist.
- [ ] **P-11** ⚪ ⚙️ Backend · Owner: Poly · ⏱ 1.5 h · ⬜
      Return the user's circuit as OpenQASM (`qiskit.qasm3`) so players can copy it.

---

## 7. Integration and QA (everyone)

- [ ] **Q-1** 🔴 🔀 Both · Owner: Darong + Poly · ⏱ 1 h · ⬜
      Playwright starts **both** servers (frontend + backend) so E2E tests use real results.
- [ ] **Q-2** 🔴 🔀 Both · Owner: everyone · Sun 13:00–16:00 · ⬜
      Test matrix: each person tests the games they did not build: 3 match types · n = 7 and 10 · Ideal /
      Low-noise / Noisy / one Custom combination · undo / reset · too many Grover rounds (overshoot) · wrong BV order ·
      backend-off message · result saved on Compare · fits 1280×800 · no console errors. Bugs → owner.
- [ ] **Q-3** 🔴 🔀 Both · Owner: Darong · Sun 16:00 · ⬜
      Release: all PRs merged; `npm run build`, `npm test`, `npm run test:e2e`, `pytest` pass; README statuses
      updated; fresh clone works on a teammate's laptop; tag `v1.0`.

---

## 8. Schedule

| Time | Darong | Chanrat | Chhenghab | Seavthean | Poly |
|---|---|---|---|---|---|
| **Sat 09:00** | 🗣 Kick-off (15 min): read `docs/requirements.md` + section 1 here |||||
| Sat 09–12 | D-1, D-3 | **C-1** (shared UI) | H-1 | S-1 | **P-1, P-2**, P-3 |
| **Sat 12:00** | 🗣 Check-in: contracts posted? shared UI merged? |||||
| Sat 13–18 | D-2, D-5, D-4 | C-2, C-3, C-4 | H-2, H-3 | S-2, S-3 | P-3, P-5, P-4 |
| Sat 18–22 | D-6, reviews | C-5, C-6 | H-4, H-5 | S-4, S-5 | P-6, Q-1 |
| **Sat 22:00** | 🗣 Check-in: **all 3 games playable with real backend results?** |||||
| Sun 09–13 | D-7, D-8, D-9 | C-7, C-8 | H-6, H-7, H-8 | S-6 → S-9 | P-7, P-8, P-9 |
| **Sun 13:00** | 🗣 Code freeze (bug fixes only) · Q-2 test matrix |||||
| **Sun 16:00** | Q-3 release |||||

Estimated workload: Darong ≈ 18 h · Chanrat ≈ 16 h · Chhenghab ≈ 16 h · Seavthean ≈ 17 h · Poly ≈ 17 h.

---

## 9. Risks and backup plans

| Risk | Backup plan |
|---|---|
| Contracts (1.1–1.3) late | Game owners start their backend module + tests; they only need the 4 function names of contract 1.2. |
| Executor (P-3) late | Game owners test their module directly with Qiskit `Statevector` until P-3 is merged. |
| Slow noisy runs at n = 9–10 (Grover has many gates) | Noisy runs only on Measure, not every click; fewer shots (1024 → 256) for n ≥ 9; loading state. |
| Many quick clicks → many requests | D-2 ignores out-of-date responses; optional short debounce. |
| A game isn't playable by Sat 22:00 | Drop its 🟡 tasks; a free member helps on its 🔴 tasks. |
| Voice input fails | Drop S-7/S-8; built-in tunes are enough. |
| Backend not running in the demo | Start it before presenting; games show "Start the backend to play". |
| Merge conflicts | One backend file per game (`engine/<game>.py`); shared frontend through Darong, backend core through Poly. |

---

## 10. Definition of Done (every task)

- [ ] Meets every "Done when" point
- [ ] `npm run build` + `npm test` pass (frontend) / `pytest` passes (backend), with new tests for new logic
- [ ] Quantum numbers shown in the UI come from the backend response, never from frontend calculations
- [ ] No browser console errors; fits 1280×800
- [ ] Pull request reviewed and merged into `main`

## 11. Git workflow

1. `git checkout main` → `git pull`
2. `git checkout -b <task-id>-<short-name>` (e.g. `C-2-grover-circuit`)
3. Small commits with short messages; push; open a pull request titled with the task ID
4. Review → merge. Never push directly to `main`. Never edit another member's game folder or game module.
