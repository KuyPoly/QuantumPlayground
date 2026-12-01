# Quantum Playground: Final Requirements

**Status:** agreed baseline for implementation · **Deadline:** Sunday, Nov 29
This document replaces all earlier architecture notes. `README.md`, `backlog.md` and `task.md` must follow it.

> **Core principle:** the **user controls** the quantum algorithm, the **backend builds and runs the real
> Qiskit circuit** with Qiskit Aer, and the **frontend only visualizes** the returned results.

---

## 1. Project overview

Quantum Playground is a web-based educational platform that teaches three quantum algorithms through games:

| Game | Route | Algorithm | Classical competitor |
|---|---|---|---|
| Treasure Hunt | `/game1` | Grover's search | Linear search |
| Secret Code | `/game2` | Bernstein–Vazirani | One query per bit |
| Melody Detective | `/game3` | Quantum Fourier Transform | DFT and FFT |

**Learning objectives:** users should understand *how* each algorithm works by applying its operations
themselves, watching the probabilities change, seeing what happens when they do it wrong, comparing with a
classical approach, and seeing how noise damages the result.

**Scope:**
- Simulation only, with the **Qiskit Aer library**. **No real quantum hardware, no real-device calibration data.**
- No user accounts or database. Progress is stored in the browser (`localStorage`).

---

## 2. Architecture

```
 Browser (React + TypeScript)                    Server (FastAPI + Qiskit + Qiskit Aer)
┌────────────────────────────────┐   POST      ┌──────────────────────────────────────────┐
│ 1. User applies operations     │ ──────────▶ │ 4. Validate request (schemas)            │
│    (Oracle, Diffuser, H, ...)  │  op list +  │ 5. Build Qiskit circuit from the op list │
│ 2. Frontend records the list   │  settings   │ 6. Run on Qiskit Aer (ideal / noisy)     │
│    of operations, in order     │             │ 7. Run the classical competitor          │
│ 3. Sends the WHOLE list        │ ◀────────── │ 8. Return per-step probabilities, counts,│
│ 9. Animates + visualizes       │   JSON      │    noise config, metadata                │
└────────────────────────────────┘             └──────────────────────────────────────────┘
```

### 2.1 Frontend responsibilities
Game UI · operation buttons · circuit drawing · probability charts · animation · explanations ·
match flow (setup → play → result) · counting the **user's** steps · Compare board · XP/profile.

### 2.2 Backend responsibilities
Circuit construction · Qiskit Aer execution (ideal and noisy) · noise models · classical competitors ·
validation of inputs · correctness tests · reference checks.

### 2.3 Rules
- **R1:** The frontend **never computes quantum results**. Every probability, count and success rate shown
  as a quantum result comes from the backend response.
- **R2:** No hardcoded or precomputed quantum data in the frontend. No noise formulas such as
  F·P + (1−F)/N with F = (1−ε)^G (tested: off from Aer by up to 0.26).
- **R3:** **Stateless execution.** On each user action, the frontend sends the **full operation list so far**.
  The backend rebuilds the circuit from scratch and returns results for every step. No per-gate requests,
  no server-side session.
- **R4:** The order of operations is preserved exactly as the user applied them.
- **R5:** If the backend is not running, the games show *"Start the backend to play"*. They do not fall back
  to fake results.
- **R6:** The old browser simulators (`sim/grover.ts`, `sim/qft.ts` in the old repo) may be reused only for
  **non-quantum** UI helpers (layout, drawing) and as **test references**, never as the source of displayed results.

---

## 3. User-controlled execution

### 3.1 General
- The user applies operations one at a time; after each operation the probabilities are updated (from the backend).
- The user decides when to **Measure**. Measuring runs the circuit with shots and shows the counts.
- The user can **Undo** the last operation and **Reset** to the start.
- Wrong but valid choices are **allowed** (they are part of learning), e.g. too many Grover rounds, skipping H in BV.
- Unknown operations, operations not allowed in that game, or more than the maximum number of operations
  are **rejected** with HTTP 422.

### 3.2 Operations per game

| Game | Operations the user can apply | Starts with | Max ops |
|---|---|---|---|
| **Grover** | `oracle`, `diffuser`, `measure` | equal superposition (H on all, automatic) | 3 × optimal rounds × 2 |
| **BV** | `h_all`, `oracle` (the single query), `measure` | all qubits \|0⟩ (+ ancilla prepared) | 10 |
| **QFT** | `qft_layer` (next layer: H on one qubit + its controlled-phase gates), `swap` (final swaps), `measure` | the tune's state (built-in or voice) | n + 2 |

- **Grover** must show: too few rounds → low target probability; optimal ≈ (π/4)·√N → near 100 %;
  too many → **overshooting** (probability falls again).
- **BV** correct order: `h_all → oracle → h_all → measure`. Other orders give wrong answers, and the UI explains why.
- **QFT** layers are applied in order; measuring after a partial QFT is allowed and shows a partial result.

### 3.3 Hidden information
- In a **match**, the Grover target, BV secret and QFT tune are **hidden** from the user until the result screen.
- In **Learn mode** (practice), the user may choose and see the target/secret.
- The frontend picks the hidden value at random and sends it in the request (BV: the secret comes from `GET /api/bv/secret?n=`, which runs H on every qubit and measures once). The UI must not display it before the result.

---

## 4. Matches and classical comparison (kept from earlier decisions)

| Item | Rule |
|---|---|
| Match types | **You vs Quantum**, **Bot vs Quantum**, **You vs Bot vs Quantum** (take turns: user plays first, then bot and quantum results are revealed) |
| Steps (Grover) | user: chests opened · bot: chests checked · quantum: oracle calls |
| Steps (BV) | user: questions asked · bot: queries (= n) · quantum: oracle calls (= 1 if done correctly) |
| Steps (QFT) | user: note guesses · bot: DFT (N²) / FFT (N·log₂N) operations · quantum: gates in the user's circuit |
| Success rate (quantum) | **correct shots ÷ total shots** from the backend (default 1024 shots), ideal and noisy |
| Success rate (bot / user) | bot: 100 % (exact algorithm) · user: 100 % or 0 % for their attempt |
| Winner | among competitors with the **correct answer**, **fewest steps** wins; tie → quantum; nobody correct → no winner |
| Qubits | **7 to 10** in all games (default 7) |

The classical competitors run in the **backend** (one tested implementation) and are returned in the same
response. The user's steps are counted by the frontend (they are not a quantum result).

---

## 5. Noise simulation

### 5.1 Channels (all via Qiskit Aer `NoiseModel`)

| Channel | Qiskit Aer | Applied to | What the user learns |
|---|---|---|---|
| **Ideal** | no noise model | – | the baseline |
| **Bit flip** | Pauli X error | after gates | \|0⟩ and \|1⟩ swap by mistake |
| **Phase flip** | Pauli Z error | after gates | the sign/phase changes; this destroys interference, so results still change |
| **Depolarizing** | `depolarizing_error` (1- and 2-qubit) | after gates | general errors: the state becomes more random |
| **Readout** | `ReadoutError` | **measurements only** | the state is right but the reading is wrong |

### 5.2 Profiles (what the user picks)

| Profile | Channels | Meaning |
|---|---|---|
| **Ideal simulator** | none | baseline |
| **Low-noise device** | depolarizing + readout | a more reliable *illustrative* device |
| **Noisy device** | depolarizing + readout | a less reliable *illustrative* device |
| **Custom** | user picks any combination of bit flip, phase flip, depolarizing, readout | each at **low** or **high** level |

### 5.3 Parameters (backend config, `backend/app/engine/noise.py`)

Illustrative values, **not** a real device. They are kept in one config so they are easy to change and to document.

| Level / profile | 1-qubit gate error | 2-qubit gate error | Readout error |
|---|---|---|---|
| Low (and *Low-noise device*) | 0.1 % | 1 % | 1 % |
| High (and *Noisy device*) | 1 % | 5 % | 5 % |

- Different operations have different error rates (2-qubit gates are worse than 1-qubit gates).
- The response always includes the profile, channels and parameter values used.
- The UI labels profiles as **"illustrative device profiles (simulated with Qiskit Aer)"**, never as a named real machine.

### 5.4 Ideal vs noisy
- **Per-step probabilities** (after each operation) are computed with the **ideal** statevector, for all n = 7–10.
- **Noisy results** are computed for the **final measurement** (counts with shots). Per-step noisy
  probabilities are out of scope: density matrices at n = 10 are too large.
- The result screen shows **ideal vs noisy success rate side by side** for the same circuit.

### 5.5 Noise vs error-rate chart (Compare → Noise tab)
A separate **validation view**: success probability of the standard algorithm circuit vs error rate.
- `GET /api/noise?alg=grover|bv|qft&n=7|8&channel=depolarizing|bit-flip|phase-flip|readout`
- Transpile to basis `['cx','u']` at `optimization_level=0`; G = gate count of the **algorithm circuit only**
  (input preparation is not counted or noised); `AerSimulator(method='density_matrix')`;
  13 error rates log-spaced from 1e-4 to 1e-1; results **cached** per (alg, n, channel).
- Response: `{alg, n, channel, gates, ideal, eps[13], success[13]}`.
- **Reference values** (depolarizing, n = 6, engine level, accept ±2 points; checked with Qiskit 2.6 / Aer 0.18):

  | | Gates | Success at 0.1 % | Success at 1 % |
  |---|---|---|---|
  | Grover | ≈ 2706 | ≈ 17.1 % | ≈ 1.6 % |
  | QFT | 90 | ≈ 94.7 % | ≈ 58.6 % |
  | BV | ≈ 18 | ≈ 99.1 % | ≈ 91.4 % |

---

## 6. API

All endpoints are under `/api`, documented at `http://localhost:8000/docs`. Invalid input → HTTP 422.

### 6.1 `POST /api/grover`, `POST /api/bv`, `POST /api/qft`

**Request**

| Field | Type | Notes |
|---|---|---|
| `n_qubits` | int | 7–10 |
| `ops` | list of strings | the user's operations in order (section 3.2) |
| `target` / `secret` / `tune` | game-specific | the hidden value (Grover target index, BV bit string, QFT notes or voice samples) |
| `noise` | object | `{profile: "ideal" \| "low" \| "noisy" \| "custom", channels?: [{type, level}]}` |
| `shots` | int | default 1024, max 20 000 |
| `include_classical` | bool | true when the match includes the bot |
| `seed` | int, optional | for reproducible tests |

**Response**

| Field | Notes |
|---|---|
| `steps` | one entry per operation: `{op, probabilities}` (ideal) |
| `final` | `{ideal: {probabilities, counts}, noisy: {counts, success_rate} \| null}` |
| `success_rate` | ideal and noisy, as correct shots ÷ shots |
| `answer` | the most frequent measured result |
| `classical` | `{answer, steps}` when requested |
| `noise` | profile, channels and parameter values used |
| `circuit` | `{depth, gate_counts, num_qubits}` |
| `meta` | e.g. Grover optimal rounds, θ; BV correct order; QFT gate count |

### 6.2 `GET /api/noise`
See section 5.5.

### 6.3 `GET /api/health`
Already implemented.

---

## 7. Testing and validation

| Area | Tests |
|---|---|
| Grover | oracle flips the target's sign · diffuser = inversion about the mean · P(k) = sin²((2k+1)θ) for every k · overshooting after the optimal k |
| BV | correct order recovers s for many secrets at n = 7 and 10 · wrong orders don't |
| QFT | output = DFT for several inputs at n = 7 and 8 · partial layers match the expected partial transform |
| Noise | ideal = no noise · each channel changes results as expected · readout changes counts but not the state · combined channels work · Noisy profile hurts more than Low-noise · reference values (5.5) |
| Classical | linear search ≤ N steps, average ≈ N/2 · BV bot uses n queries · DFT = FFT result, step counts N² and N·log₂N |
| Cross-validation | NumPy reference = Qiskit ideal probabilities (difference < 1e-9) · counts compared with a sampling tolerance |
| API | valid requests → 200 · bad qubits (6, 11), unknown ops, too many ops → 422 |
| Frontend | match logic and winner rule (Vitest) · E2E: each game, each match type, to the result screen, backend running |

Results are written in `docs/validation.md`.

---

## 8. Priorities (2 days)

| Priority | Scope |
|---|---|
| 🔴 **Saturday** | Backend circuits + Aer execution (ideal) for all 3 games with per-step probabilities · API endpoints · operation buttons + probability charts in all 3 games · Bot vs Quantum and You vs Quantum · result screen · Ideal / Low-noise / Noisy profiles |
| 🟡 **Sunday** | Custom noise (combined channels) · ideal vs noisy on the result screen · You vs Bot vs Quantum · Noise tab (5.5) · Compare board · voice input · full test suite and `docs/validation.md` |
| ⚪ **If time** | UI refresh · Qiskit code export |
| ❌ **Out of scope** | real quantum hardware · real device calibration data · per-step noisy probabilities · user accounts / database |

---

## 9. Known limitations (to state in the README and presentation)

- Everything is a **classical simulation** of quantum circuits with Qiskit Aer; no real hardware is used.
- Device profiles are **illustrative**, not a model of a specific machine.
- The games **need the backend running**; there is no offline mode.
- Per-step probabilities are ideal; noise is shown on the final measurement.
- Loading classical data (e.g. a voice recording) into a quantum state is set directly in the simulator;
  on real hardware this is expensive. The game must not claim a real speed-up.
- 10 qubits is the maximum; larger circuits (especially Grover with noise) get slow.

---

## 10. Ownership (matches `task.md`)

| Area | Owner |
|---|---|
| Shared frontend (match logic, result screen, API client, noise profile UI, Noise tab) + backend noise models (`noise.py`) | **Darong** (Member 1) |
| Treasure Hunt frontend (Grover controls, charts, match) | **Chanrat** (Member 2) |
| Secret Code frontend (BV controls) + Compare board | **Chhenghab** (Member 3) |
| Melody Detective frontend (QFT controls, voice) | **Seavthean** (Member 4) |
| Backend: circuits, Aer execution, per-step results, classical competitors, API endpoints, `/api/noise`, validation | **Poly** (Member 5) |

Each game owner also writes the **E2E test** for their game and agrees their request/response fields with Poly.

---

## 11. Decisions made in this document (changed from earlier plans)

| Earlier | Now |
|---|---|
| Gameplay simulated in the browser | **All quantum results from the backend** (R1) |
| Algorithm runs automatically (optimal rounds) | **User applies each operation** (section 3) |
| Noise = 2 % / 5 % / 10 % presets | **Channels + illustrative profiles** with per-operation error rates (section 5) |
| Frontend "approximate game rule" for noise | **Removed** (would break R1) |
| Success rate = run the game 100 times in the browser | **Correct shots ÷ shots** from Aer |
| 6–10 qubits | **7–10 qubits** |
| Real-device presets (`qiskit-ibm-runtime`) as a stretch goal | **Out of scope** (library simulation only) |
