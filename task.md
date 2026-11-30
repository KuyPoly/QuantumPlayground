# Task Division: 5 Members · Sat Nov 28 – Sun Nov 29

Short version. Full details ("done when", dependencies): [`backlog.md`](backlog.md) · Spec: [`docs/requirements.md`](docs/requirements.md)

> The **user controls** the algorithm, the **backend runs the real Qiskit circuit** on Qiskit Aer,
> the **frontend only visualizes** the results. No quantum maths in the frontend.

| # | Name | Frontend | Backend |
|---|---|---|---|
| 1 | **Darong** (lead) | Noise profile UI, API client, match logic, result screen, Noise tab, reviews | **Noise models** (`engine/noise.py`) + noise tests |
| 2 | **Chanrat** | **Shared UI port** (first!), Treasure Hunt game | Grover circuit module (`engine/grover.py`) + tests |
| 3 | **Chhenghab** | Secret Code game, Compare board | BV circuit module (`engine/bv.py`) + tests |
| 4 | **Seavthean** | Melody Detective game, voice input | QFT circuit module (`engine/qft.py`) + tests |
| 5 | **Poly** | – | **Backend core**: schemas, executor (Aer), API routes, classical competitors, `/api/noise`, NumPy cross-validation |

**Why each game owner also writes a backend file:** you understand your algorithm best, and one file per game
avoids merge conflicts. Poly owns the executor and API that run all of them.

---

## Contracts (Saturday 10:00, before building against each other)

| Contract | Owner | Who uses it |
|---|---|---|
| API request/response (requirements §6) | Poly | everyone |
| Game module: `prepare`, `apply(op)`, `is_correct`, `meta` | Poly | Chanrat, Chhenghab, Seavthean |
| Noise: profile / channels → Aer `NoiseModel` + config | Darong | Poly |
| `run.ts`, `match.ts`, `ResultModal` props | Darong | game owners |

---

## Member 1: Darong

**Saturday**
- [ ] D-1 Noise profile setting: Ideal / Low-noise / Noisy / Custom (channels)
- [ ] D-2 `shared/api/run.ts`: send the op list, get results; "backend offline" handling
- [ ] D-3 `shared/sim/match.ts` + tests: match types, winner rule
- [ ] D-4 `ResultModal`
- [ ] D-5 ⚙️ `backend/app/engine/noise.py`: bit flip, phase flip, depolarizing, readout, combined; per-operation rates
- [ ] D-6 ⚙️ `backend/tests/test_noise.py`

**Sunday**
- [ ] D-7 Ideal vs noisy on the result screen
- [ ] D-8 Compare → Noise tab (from `/api/noise`)
- [ ] D-9 Profile XP and ranks · D-10 Review + merge · D-11 Clean-up of obsolete files

**Later (nice to have)**
- [ ] D-13 Real-device noise profile from an IBM fake backend (`NoiseModel.from_backend`)

## Member 2: Chanrat

**Saturday**
- [ ] C-1 Port shared UI: `CircuitView`, `Stepper`, `Intro`, `Menu`, `Lamp`, `format`, `audio`, `circuit.ts` (**first**)
- [ ] C-2 ⚙️ `engine/grover.py`: oracle, diffuser, measure
- [ ] C-3 ⚙️ Grover tests: sin²((2k+1)θ), overshooting
- [ ] C-4 Grover page: Oracle / Diffuser / Measure / Undo / Reset, animated probabilities
- [ ] C-5 You vs Quantum + Bot vs Quantum · C-6 Result + save

**Sunday**
- [ ] C-7 You vs Bot vs Quantum · C-8 E2E test

## Member 3: Chhenghab

**Saturday**
- [ ] H-1 ⚙️ `engine/bv.py`: H all, oracle, measure
- [ ] H-2 ⚙️ BV tests: recovers the secret in 1 query; wrong orders fail
- [ ] H-3 BV page: H all / Oracle / Measure / Undo / Reset, probabilities, secret display
- [ ] H-4 You vs Quantum + Bot vs Quantum · H-5 Result + save

**Sunday**
- [ ] H-6 You vs Bot vs Quantum · H-7 Compare board · H-8 E2E test

## Member 4: Seavthean

**Saturday**
- [ ] S-1 ⚙️ `engine/qft.py`: tune state, QFT layers, swap, measure
- [ ] S-2 ⚙️ QFT tests: equals the DFT
- [ ] S-3 QFT page: Next layer / Swap / Measure / Undo / Reset, waveform + spectrum
- [ ] S-4 You vs Quantum + Bot vs Quantum · S-5 Result + save

**Sunday**
- [ ] S-6 You vs Bot vs Quantum · S-7 Voice recorder · S-8 Voice → tune · S-9 E2E test

## Member 5: Poly

**Saturday**
- [ ] P-1 ⚙️ Schemas + post the API contract
- [ ] P-2 ⚙️ Post the game-module contract + example module
- [ ] P-3 ⚙️ Executor: per-step ideal probabilities, ideal + noisy shots, success rate
- [ ] P-4 ⚙️ API routes `/api/grover`, `/api/bv`, `/api/qft`
- [ ] P-5 ⚙️ Classical competitors + tests · P-6 ⚙️ NumPy reference

**Sunday**
- [ ] P-7 ⚙️ Cross-validation + `docs/validation.md`
- [ ] P-8 ⚙️ `GET /api/noise` (error-rate sweep, cache, reference test)
- [ ] P-9 ⚙️ API tests · P-10 ⚙️ Remove obsolete stubs

## Everyone

- [ ] Q-1 E2E runs with both servers (Darong + Poly)
- [ ] Q-2 Sunday 13:00–16:00: test the games you didn't build
- [ ] Q-3 Sunday 16:00: release `v1.0` (Darong)

---

## Schedule

| When | Goal |
|---|---|
| **Sat 09:00** | Kick-off: read `docs/requirements.md` together |
| **Sat 12:00** | Contracts posted, shared UI merged |
| **Sat 22:00** | All 3 games playable with **real backend results** (2 match types, Ideal / Low-noise / Noisy) |
| **Sun 13:00** | Code freeze, cross-testing |
| **Sun 16:00** | Release |

## Git rules

1. `git pull` → `git checkout -b <task-id>-<name>` (e.g. `D-5-noise-models`)
2. Small commits, push, pull request titled with the task ID
3. `npm test` / `pytest` must pass before merging
4. Don't edit another member's game folder or game module. Shared frontend → Darong, backend core → Poly.
5. Stuck for more than 30 minutes? Ask in the group chat.
