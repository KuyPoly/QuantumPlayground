# Task Division: 5 Members · 2 Days (Sat Nov 28 – Sun Nov 29)

| Member | Name | Task | Folder |
|---|---|---|---|
| 1 | Darong | Shared core: match controller, noise, result screen, shared UI | `frontend/src/shared/` |
| 2 | Chanrat | Game 1: Treasure Hunt (Grover) | `frontend/src/games/grover/` |
| 3 | Chhenghab | Game 2: Secret Code (Bernstein-Vazirani) + Compare board | `frontend/src/games/bv/`, `frontend/src/pages/compare/` |
| 4 | Seavthean | Game 3: Melody Detective (QFT) + voice input | `frontend/src/games/qft/` |
| 5 | Poly | Backend + Qiskit export + validation | `backend/` |

**Every game must have:**
- 3 match types: You vs Quantum, Bot vs Quantum, You vs Bot vs Quantum
- 6 to 10 qubits (default 7)
- Noise: none, bit flip, phase flip, depolarizing, readout × 2% / 5% / 10%
- Result screen: steps + success rate for each player, ideal vs noisy

**Reuse the old repo** (`KuyPoly/Quantum-Playground`, branch `feat/frontend-games`): Grover, QFT, noise,
shared UI, Compare board, Qiskit export and backend code already work there. Copy and adapt. Only BV is new.

---

## Schedule

| When | Goal |
|---|---|
| **Sat morning** | Darong pushes `noise.ts`, `match.ts` and the `ResultModal` props. Others port their sim + bot + tests. |
| **Sat night** | All 3 games playable (Bot vs Quantum + You vs Quantum) with noise and result screen. |
| **Sun morning** | Remaining features: You vs Bot vs Quantum, ideal vs noisy, Compare board, voice, backend. |
| **Sun afternoon** | Everyone tests every game, fix bugs, submit. |

**Saturday tasks come first.** Sunday tasks are only started once your Saturday tasks are merged.

---

## Member 1: Darong, Shared core

**Saturday (morning first: everyone needs these)**
- [ ] `shared/sim/noise.ts` + tests: the 5 noise types (port from old repo)
- [ ] `shared/sim/match.ts` + tests: shared match controller for all games: runs user / bot / quantum by match type, counts steps, picks the winner, builds the result
- [ ] `shared/ui/ResultModal.tsx`: user / bot / quantum steps + success rate. Post its props in the group chat.
- [ ] `shared/sim/circuit.ts`, `cost.ts` (port from old repo)
- [ ] `shared/ui/`: `CircuitView`, `Stepper`, `Intro`, `Menu`, `Lamp`, `audio.ts`, `format.ts` (port from old repo)

**Sunday**
- [ ] `ResultModal`: ideal vs noisy side by side
- [ ] `shared/store/profile.ts`: XP, ranks, best results (merge from old repo)
- [ ] Review + merge pull requests; delete `ComingSoon.tsx` when all games are done

## Member 2: Chanrat, Treasure Hunt (Grover)

**Saturday**
- [ ] `sim/grover.ts` + tests (port from old repo)
- [ ] `sim/bot.ts` + tests: classical linear search with a check counter
- [ ] `store.ts` + `components/` (`Board`, `ArrowView`, `CoachCard`, `RoundsPopup`) (port from old repo)
- [ ] `GroverGame.tsx`: real game, Bot vs Quantum + You vs Quantum, with noise (use `match.ts`)
- [ ] Show `ResultModal`, save with `addResult`

**Sunday**
- [ ] You vs Bot vs Quantum
- [ ] E2E test: play Grover in `frontend/e2e/smoke.spec.ts`

## Member 3: Chhenghab, Secret Code (Bernstein-Vazirani) + Compare board

**Saturday**
- [ ] `sim/bv.ts` + tests: oracle f(x) = s·x mod 2, recovers `s` in 1 query (new)
- [ ] `sim/bot.ts` + tests: classical solver, n queries (one per bit)
- [ ] `store.ts` + `components/` (secret code display, query panel, bit reveal)
- [ ] `BvGame.tsx`: real game, Bot vs Quantum + You vs Quantum, with noise (use `match.ts`)
- [ ] Show `ResultModal`, save with `addResult`

**Sunday**
- [ ] You vs Bot vs Quantum
- [ ] `pages/compare/CompareBoard.tsx`: results by game and match type (port from old repo)

## Member 4: Seavthean, Melody Detective (QFT) + voice input

**Saturday**
- [ ] `sim/qft.ts` + tests (port from old repo)
- [ ] `sim/bot.ts` + tests: classical DFT and FFT with step counters
- [ ] `store.ts` + `components/` (`Waveform`, `Spectrum`, `Layers`) (port from old repo)
- [ ] `QftGame.tsx`: real game, Bot vs Quantum + You vs Quantum, with noise (use `match.ts`)
- [ ] Show `ResultModal`, save with `addResult`

**Sunday**
- [ ] You vs Bot vs Quantum
- [ ] `components/VoiceRecorder.tsx`: record voice, resample to N = 2^n, use as the signal

## Member 5: Poly, Backend + Qiskit export + validation

**Saturday**
- [ ] `backend/app/engine/`: `numpy_sim`, `circuits`, `qiskit_sim`, `classical` (port from old repo)
- [ ] `backend/app/api/`: real `grover`, `bv`, `qft` endpoints (replace the 501 placeholders)
- [ ] `frontend/src/shared/sim/qiskitExport.ts`: Grover + QFT (port), BV (new)

**Sunday**
- [ ] `backend/app/engine/noise.py`: the same 5 noise types as Qiskit Aer noise models
- [ ] `backend/tests/`: NumPy vs Qiskit check, algorithm tests
- [ ] Qiskit cross-check script: browser results vs Qiskit Aer, ideal + noisy

---

## Git rules

1. `git pull` before you start
2. Work on your own branch: `git checkout -b <your-task>`
3. Push and open a pull request
4. `npm test` / `pytest` must pass before merging
5. Don't edit another member's folder. Shared code goes through Darong.
6. Stuck for more than 30 minutes? Ask in the group chat.
