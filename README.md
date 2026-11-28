# Quantum Playground

A web-based educational platform that teaches three foundational quantum algorithms through interactive games.
Players **build and run the quantum algorithm themselves**, watch the probabilities change after every
operation, race a classical computer, and see how quantum noise damages the result.

> **Core principle:** the **user controls** the algorithm, the **backend builds and runs the real Qiskit circuit**
> on the Qiskit Aer simulator, and the **frontend visualizes** the real results.

| Game | Route | Algorithm | What the player controls | Classical competitor |
|---|---|---|---|---|
| Treasure Hunt | `/game1` | Grover's search | Oracle, Diffuser, Measure, as many rounds as they like | Linear search (≈ N/2 checks) |
| Secret Code | `/game2` | Bernstein–Vazirani | H on all, Oracle (one query), Measure, in any order | One query per bit (n queries) |
| Melody Detective | `/game3` | Quantum Fourier Transform | QFT layers one by one, Swap, Measure | DFT (N²) and FFT (N·log₂N) |

> **Project status:** the base project is set up (routing, setup screen, API skeleton). The games, the Qiskit
> engine and the noise models are **being built**. See [`backlog.md`](backlog.md) for what is done and what is not.
> Full spec: [`docs/requirements.md`](docs/requirements.md).

---

## Contents

1. [Learning objectives](#learning-objectives) · 2. [How players control the algorithms](#how-players-control-the-algorithms) ·
3. [Architecture](#architecture) · 4. [How a circuit is executed](#how-a-circuit-is-executed) ·
5. [Noise simulation](#noise-simulation) · 6. [Quantum vs classical](#quantum-vs-classical) ·
7. [Project structure](#project-structure) · 8. [Setup](#setup) · 9. [Run](#run) · 10. [Tests](#tests) ·
11. [API documentation](#api-documentation) · 12. [Adding libraries](#adding-libraries) · 13. [Troubleshooting](#troubleshooting) ·
14. [Limitations](#limitations) · 15. [Docs](#docs)

---

## Learning objectives

After playing, a user should be able to:
- explain what each operation (Oracle, Diffuser, Hadamard, controlled-phase, Swap, Measure) does to the state;
- see **why** Grover needs about (π/4)·√N rounds, and what happens with too few or too many (**overshooting**);
- see why Bernstein–Vazirani finds an n-bit secret with **one** query, and why the order of operations matters;
- see how the QFT turns a signal into its frequencies, layer by layer;
- compare the cost of the quantum and classical approaches as n grows;
- describe how bit-flip, phase-flip, depolarizing and readout noise affect a quantum algorithm.

## How players control the algorithms

1. **Setup:** choose the match type, the number of qubits (**7 to 10**) and the noise profile.
2. **Play:** apply operations one at a time. After each one, the probabilities update.
3. **Measure** whenever you decide. Measuring runs the circuit with shots and shows the counts.
4. **Undo / Reset** at any time. Wrong but valid choices are allowed, because they teach something:
   too many Grover rounds lower the target's probability; skipping a Hadamard in BV gives a wrong answer.
5. **Result:** compare your steps, the classical bot's and the quantum algorithm's, and ideal vs noisy success.

The hidden value (Grover target, BV secret, QFT tune) stays hidden during a match. In **Learn** mode you can
choose it and watch.

| Match type | Who plays |
|---|---|
| You vs Quantum | you (solving it classically by hand) and the quantum algorithm |
| Bot vs Quantum | the classical algorithm and the quantum algorithm; you watch |
| You vs Bot vs Quantum | all three, taking turns (you first, then the others are revealed) |

---

## Architecture

```
 Browser: frontend/ (React + TypeScript)             Server: backend/ (FastAPI + Qiskit + Qiskit Aer)
┌───────────────────────────────────────┐   POST   ┌───────────────────────────────────────────────┐
│ Game UI: operation buttons, circuit,   │ ───────▶ │ api/        validate the request              │
│ probability charts, animations         │ op list  │ engine/<game>.py  build the Qiskit circuit   │
│                                        │ + noise  │ engine/qiskit_sim.py  run it on Qiskit Aer   │
│ Records the user's operations in order │          │ engine/noise.py   Aer NoiseModel             │
│ Counts the user's own steps            │ ◀─────── │ engine/classical.py  classical competitor    │
│ Shows results, XP, Compare board       │   JSON   │ engine/numpy_sim.py  reference (tests only)  │
└───────────────────────────────────────┘          └───────────────────────────────────────────────┘
```

| | Frontend | Backend |
|---|---|---|
| Does | UI, user interaction, circuit drawing, charts, animation, explanations, match flow, progress (XP in `localStorage`) | circuit construction, Qiskit Aer execution (ideal and noisy), noise models, classical competitors, validation, tests |
| Never does | compute quantum probabilities or noise, or show made-up results | store users (there is no database) |

**Qiskit** builds the circuits (Grover oracle and diffuser, BV oracle, QFT layers).
**Qiskit Aer** simulates them on a classical computer: statevector for the step-by-step probabilities, shots for
measurement counts, and `NoiseModel` for noise. **No real quantum hardware is used.**

## How a circuit is executed

1. The user clicks an operation (e.g. **Oracle**).
2. The frontend appends it to the operation list and sends the **whole list** to `POST /api/<game>`
   (stateless: no per-gate requests, no server session).
3. The backend validates the request and builds the circuit: `prepare` (start state) + one fragment per operation.
4. Qiskit Aer computes the **ideal probabilities after each operation**.
5. On **Measure**, it also runs the circuit with shots, ideal and with the chosen noise model.
6. The backend runs the classical competitor (if the match includes the bot).
7. The response contains per-step probabilities, counts, success rates, the noise configuration used, circuit
   information and game facts. The frontend animates and displays it.

If the backend is not running, the games show *"Start the backend to play"*. There is no fake fallback.

## Noise simulation

All noise is simulated in the backend with a Qiskit Aer `NoiseModel`.

| Channel | Qiskit Aer | Applied to | Effect |
|---|---|---|---|
| Ideal | – | – | no noise, the baseline |
| Bit flip | Pauli X error | gates | \|0⟩ ↔ \|1⟩ by mistake |
| Phase flip | Pauli Z error | gates | phase changes; breaks interference |
| Depolarizing | `depolarizing_error` | gates (1- and 2-qubit) | the state becomes more random |
| Readout | `ReadoutError` | measurements only | the state is right, the reading is wrong |

| Profile | Contents |
|---|---|
| Ideal simulator | no noise |
| Low-noise device | depolarizing + readout, low rates |
| Noisy device | depolarizing + readout, higher rates |
| Custom | any combination of the four channels, each low or high |

Rates differ per operation (2-qubit gates are worse than 1-qubit gates; readout has its own rate) and are set
in one backend config (`backend/app/engine/noise.py`). These are **illustrative profiles**, not a model of a
specific real device. Step-by-step probabilities are ideal; noise is applied to the final measurement, and the
result screen shows **ideal vs noisy** for the same circuit.

The Compare board's **Noise tab** shows success vs error rate (from `GET /api/noise`), checked against reference
values in `docs/requirements.md` section 5.5.

## Quantum vs classical

| | Grover | Bernstein–Vazirani | QFT |
|---|---|---|---|
| Quantum step | one oracle call | one oracle call | one gate |
| Classical step | one chest checked | one query | one DFT/FFT operation |
| Quantum cost | ≈ (π/4)·√N | 1 | ≈ n²/2 gates |
| Classical cost | ≈ N/2 (N worst) | n | N² (DFT), N·log₂N (FFT) |

- **Success rate:** quantum = correct shots ÷ shots (default 1024); bot = 100 % (exact); user = 100 % or 0 %.
- **Winner:** among competitors with the correct answer, the fewest steps wins; tie → quantum.
- N = 2^n. The classical competitors run in the backend; the user's steps are counted in the frontend.

---

## Project structure

✅ = has working code · 📝 = empty starter file (to be written) · 🆕 = planned file, not created yet · 🗑 = obsolete, will be removed

```
QuantumPlayground/
├── README.md, task.md, backlog.md
├── docs/
│   ├── requirements.md          ✅ final spec (source of truth)
│   ├── project-status.md        old status notes (history; superseded by requirements.md)
│   ├── tech-stack.md            old tech notes (history; superseded by requirements.md)
│   └── validation.md            🆕 validation results
├── frontend/                    Vite + React + TypeScript
│   ├── e2e/smoke.spec.ts        ✅ Playwright smoke test
│   └── src/
│       ├── main.tsx             ✅
│       ├── app/                 ✅ App.tsx, router.ts
│       ├── pages/
│       │   ├── home/Home.tsx    ✅
│       │   └── compare/         ✅ CompareBoard.tsx (basic) · 🆕 NoiseTab.tsx
│       ├── games/
│       │   ├── grover/          ✅ GroverGame.tsx (setup only) · 📝 store.ts, components/
│       │   ├── bv/              ✅ BvGame.tsx (setup only) · 📝 store.ts · 🆕 components/
│       │   ├── qft/             ✅ QftGame.tsx (setup only) · 📝 store.ts, components/ (incl. VoiceRecorder)
│       │   └── */sim/           🗑 browser simulators from the old design (quantum results now come from the backend)
│       └── shared/
│           ├── api/             ✅ client.ts · 🆕 run.ts (send operations), noise.ts (Noise tab)
│           ├── sim/             ✅ rng.ts (+ test) · 📝 circuit.ts (drawing model) · 🆕 match.ts · 🗑 noise.ts, qiskitExport.ts
│           ├── store/           ✅ results.ts
│           ├── theme/           ✅ tokens.css, base.css
│           ├── ui/              ✅ Shell, Link, GameSetup, MatchSelect, QubitPicker, NoiseSelect (to update), ComingSoon (temporary)
│           │                    📝 ResultModal, CircuitView, Stepper, Intro, Menu, Lamp, audio.ts, format.ts
│           └── types.ts         ✅ shared types (MatchType, GameSettings, QUBITS, …)
└── backend/                     FastAPI + Qiskit + Qiskit Aer
    ├── app/
    │   ├── main.py              ✅ app, CORS, /api/health, routers
    │   ├── schemas.py           ✅ base request models (to extend with ops, noise profiles)
    │   ├── api/                 ✅ grover.py, bv.py, qft.py (return 501 for now) · 🆕 noise.py
    │   └── engine/
    │       ├── grover.py        🆕 Grover circuit module
    │       ├── bv.py            🆕 BV circuit module
    │       ├── qft.py           🆕 QFT circuit module
    │       ├── qiskit_sim.py    📝 executor: runs circuits on Qiskit Aer
    │       ├── noise.py         📝 Aer NoiseModel: channels + profiles
    │       ├── classical.py     📝 classical competitors
    │       ├── numpy_sim.py     📝 NumPy reference (tests only)
    │       └── circuits.py      🗑 replaced by the per-game modules
    ├── tests/                   ✅ conftest, test_health, test_api · 📝 test_numpy_sim · 🗑 test_vs_qiskit, test_algorithms
    │                            🆕 test_grover, test_bv, test_qft, test_noise, test_vs_numpy
    ├── requirements.txt, requirements-dev.txt, pytest.ini
```

**Where does new code go?**

| I am writing… | Put it in |
|---|---|
| A screen or component for one game | `frontend/src/games/<game>/` |
| Something two or more games use (frontend) | `frontend/src/shared/` |
| A game's Qiskit circuit | `backend/app/engine/<game>.py` |
| Running circuits, noise, classical algorithms | `backend/app/engine/` |
| An API route / request or response model | `backend/app/api/`, `backend/app/schemas.py` |
| Docs | `docs/` |

Rule: quantum results are computed **only** in `backend/app/engine/`. The frontend never calculates them.

---

## Setup

### What to install first

Install these once on your computer:

| Tool | Version | Check with | Download |
|---|---|---|---|
| Git | any recent | `git --version` | https://git-scm.com/downloads |
| Node.js (includes npm) | **20.19 or newer** (LTS recommended) | `node -v` | https://nodejs.org |
| Python | **3.11 or newer** | `python3 --version` (Windows: `python --version`) | https://www.python.org/downloads |

Recommended editor: VS Code, with the **Python** and **EditorConfig** extensions.

> **Windows:** when installing Python, tick **"Add python.exe to PATH"**.
> In the commands below, use `python` instead of `python3`.


### Get the code

```bash
git clone https://github.com/KuyPoly/QuantumPlayground.git
cd QuantumPlayground
```


### Set up the frontend

```bash
cd frontend
npm install
```

This installs everything listed in `frontend/package.json` (React, zustand, Vite, TypeScript,
Vitest, Playwright, fonts) into `frontend/node_modules/`.

Optional, only needed to run the end-to-end tests:

```bash
npx playwright install chromium
```


### Set up the backend

From the project root:

**macOS / Linux**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
```

**Windows (PowerShell)**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

This creates a private Python environment in `backend/.venv/` and installs FastAPI, uvicorn,
NumPy, Qiskit and Qiskit Aer, plus pytest and httpx for testing.

- `requirements.txt`: libraries the app needs to run.
- `requirements-dev.txt`: the above, plus testing tools.

When the venv is active, your terminal prompt starts with `(.venv)`.
**Activate it every time you open a new terminal** to work on the backend.


## Run

Use **two terminals**.

**Terminal 1: backend** (http://localhost:8000, API docs at http://localhost:8000/docs)
```bash
cd backend
source .venv/bin/activate          # Windows: .venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

**Terminal 2: frontend** (http://localhost:5173)
```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser. The frontend forwards any `/api/...` request to
the backend, so http://localhost:5173/api/health should show `{"status":"ok"}`.


## Tests

The E2E tests and the games need **both** servers running (backend on 8000, frontend on 5173).

```bash
# Frontend
cd frontend
npm test              # unit tests (Vitest)
npm run test:e2e      # browser tests (Playwright): start the backend first; it starts the frontend itself
npm run build         # type-check + production build

# Backend (venv active)
cd backend
pytest
```

---

## API documentation

With the backend running, open **http://localhost:8000/docs** (interactive Swagger UI generated by FastAPI).

| Endpoint | Status | Purpose |
|---|---|---|
| `GET /api/health` | ✅ | backend is up |
| `POST /api/grover`, `/api/bv`, `/api/qft` | 📝 placeholder (501) | run the user's operations; return per-step probabilities, counts, success rates, noise config, classical result |
| `GET /api/noise` | 🆕 planned | success vs error rate for the Noise tab |

Request/response details: `docs/requirements.md` section 6.

---

## Adding libraries

```bash
# Frontend
cd frontend
npm install <package>             # runtime library
npm install -D <package>          # dev/test tool only
# commit package.json and package-lock.json

# Backend (venv active)
cd backend
pip install <package>
# then add the package name to requirements.txt (or requirements-dev.txt) and commit it
```

After pulling changes from teammates, re-run `npm install` and/or
`pip install -r requirements-dev.txt` in case new libraries were added.


## Troubleshooting

| Problem | Fix |
|---|---|
| `command not found: uvicorn` / `No module named fastapi` | The venv is not active. Run `source .venv/bin/activate` (Windows: `.venv\Scripts\Activate.ps1`) inside `backend/`. |
| PowerShell: "running scripts is disabled on this system" | Run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, then activate again. |
| `npm run dev` fails with a Node version error | Update Node.js to 20.19 or newer. |
| Port 5173 or 8000 already in use | Stop the other running server, or use another port (`npm run dev -- --port 5174`, `uvicorn ... --port 8001`). |
| `/api/...` calls fail in the browser | Make sure the backend is running on port 8000. |
| Playwright says the browser is missing | Run `npx playwright install chromium` in `frontend/`. |

Do **not** commit `node_modules/`, `.venv/`, `dist/` or `.env`. These are already in `.gitignore`.

---

## Limitations

- Everything is a **classical simulation** of quantum circuits with Qiskit Aer. No real quantum hardware is used.
- Device profiles are **illustrative**, not a model of a specific machine.
- The games **need the backend running**; there is no offline mode.
- Step-by-step probabilities are ideal; noise is applied to the final measurement.
- Voice input is loaded directly into the simulated state; on real hardware, loading data is expensive, so the game
  does not claim a real speed-up.
- Maximum 10 qubits; noisy runs of large circuits (especially Grover) can be slow.

## Docs

- [Requirements (source of truth)](docs/requirements.md)
- [Backlog (every task, with status)](backlog.md)
- [Task division (who does what)](task.md)
- Older notes, kept for history: [project-status](docs/project-status.md), [tech-stack](docs/tech-stack.md)
