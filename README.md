# Quantum Playground

Browser games that teach quantum algorithms by playing them. Each game races the quantum
algorithm against a classical solver, with ideal and noisy simulation.

| Game | Algorithm |
|---|---|
| Treasure Hunt | Grover's search |
| Secret Code | Bernstein-Vazirani |
| Melody Detective | Quantum Fourier Transform |

- **Frontend:** React + Vite + TypeScript (`frontend/`)
- **Backend:** FastAPI + Qiskit (`backend/`)

---

## 1. What to install first

Install these once on your computer:

| Tool | Version | Check with | Download |
|---|---|---|---|
| Git | any recent | `git --version` | https://git-scm.com/downloads |
| Node.js (includes npm) | **20.19 or newer** (LTS recommended) | `node -v` | https://nodejs.org |
| Python | **3.11 or newer** | `python3 --version` (Windows: `python --version`) | https://www.python.org/downloads |

Recommended editor: VS Code, with the **Python** and **EditorConfig** extensions.

> **Windows:** when installing Python, tick **"Add python.exe to PATH"**.
> In the commands below, use `python` instead of `python3`.

---

## 2. Get the code

```bash
git clone https://github.com/KuyPoly/QuantumPlayground.git
cd QuantumPlayground
```

---

## 3. Set up the frontend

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

---

## 4. Set up the backend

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

---

## 5. Run the project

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

---

## 6. Run the tests

```bash
# Frontend
cd frontend
npm test              # unit tests (Vitest)
npm run test:e2e      # browser tests (Playwright), starts the dev server itself
npm run build         # type-check + production build

# Backend (venv active)
cd backend
pytest
```

---

## 7. Architecture

### 7.1 The big picture

```
┌──────────────────────── Browser: frontend/ (React) ────────────────────────┐
│                                                                            │
│  app/            routing (App.tsx, router.ts)                              │
│    │                                                                       │
│    ├──▶ games/   ONE FOLDER PER GAME, self-contained:                      │
│    │      grover/   Treasure Hunt     (screen, components, sim, bot,       │
│    │      bv/       Secret Code        state, styles all inside)           │
│    │      qft/      Melody Detective                                       │
│    │                                                                       │
│    ├──▶ pages/   non-game pages: home/, compare/                           │
│    │                                                                       │
│    ▼                                                                       │
│  shared/         code EVERY game uses                                      │
│    sim/          noise, circuit model, Qiskit export, seeded random        │
│    ui/           reusable components (Shell, GameSetup, MatchSelect, ...)  │
│    store/        player profile (XP, results) saved in localStorage        │
│    api/          fetch wrapper for the backend                             │
│    theme/        shared CSS tokens and base styles                         │
│    types.ts      shared types (MatchType, NoiseSettings, GameSettings)     │
│                                                                            │
└──────────────────────────────┬─────────────────────────────────────────────┘
                               │  HTTP JSON:  /api/grover  /api/bv  /api/qft
                               ▼
┌──────────────────────── Server: backend/ (FastAPI) ────────────────────────┐
│  app/main.py      creates the app, CORS, mounts the routers under /api     │
│  app/api/         one router per algorithm: reads the request, calls the   │
│                   engine, returns the response                             │
│  app/schemas.py   request/response models (validation: 6-10 qubits, ...)   │
│  app/engine/      the real work: NumPy simulator, Qiskit circuits, Aer     │
│                   noisy runs, classical solvers                            │
└────────────────────────────────────────────────────────────────────────────┘
```

**Who does what**

| Part | Job | Used for |
|---|---|---|
| `frontend/src/games/<game>/sim/` | Fast simulation in the browser | Live gameplay and animations (instant, works offline) |
| `backend/app/engine/` | NumPy + Qiskit Aer simulation | Qiskit-checked results, realistic noisy runs, validation for the report |

> Whether a game uses the browser simulator, the backend, or both, is still an open
> question for the team (see `docs/project-status.md`, section 4). The structure supports both.

### 7.2 Inside one game folder

Every game has the same shape, so once you know one, you know them all:

```
games/grover/
├── GroverGame.tsx        entry: the page for /game1 (setup screen, then the game)
├── store.ts              game state + actions (zustand): start, step, measure, finish
├── grover.css            this game's styles and accent colour
├── components/           screen pieces used only by this game
│   ├── Board.tsx
│   ├── ArrowView.tsx
│   ├── CoachCard.tsx
│   └── RoundsPopup.tsx
└── sim/                  this game's maths (pure TypeScript, no React)
    ├── grover.ts         the quantum algorithm
    ├── grover.test.ts    its tests (add next to the file)
    └── bot.ts            the classical algorithm (the "bot") + step counter
```

| Game | Route | Folder | Quantum sim | Bot |
|---|---|---|---|---|
| Treasure Hunt | `/game1` | `games/grover/` | `sim/grover.ts` | `sim/bot.ts`: linear search |
| Secret Code | `/game2` | `games/bv/` | `sim/bv.ts` | `sim/bot.ts`: one query per bit |
| Melody Detective | `/game3` | `games/qft/` | `sim/qft.ts` | `sim/bot.ts`: DFT and FFT |

### 7.3 How one game works (data flow)

```
 1. Player opens /game1           app/router.ts → app/App.tsx → games/grover/GroverGame.tsx
 2. Player picks settings         shared/ui/GameSetup.tsx
                                  (MatchSelect + QubitPicker + NoiseSelect → GameSettings)
 3. Player presses Start          GameSettings goes into games/grover/store.ts
 4. The game runs                 store calls games/grover/sim/grover.ts (quantum)
                                  and games/grover/sim/bot.ts (classical), with shared/sim/noise.ts
                                  (or calls the backend through shared/api/client.ts)
 5. Screen updates                games/grover/components/*.tsx read the store and redraw
 6. Game ends                     shared/ui/ResultModal.tsx shows user vs bot vs quantum
 7. Result is saved               shared/store/profile.ts → addResult()  (localStorage)
 8. Compare page                  pages/compare/CompareBoard.tsx reads the saved results
```

Every game follows these same 8 steps. Only the simulation and the game screen differ.

### 7.4 Rules (please follow these)

1. **A game folder only imports from itself and from `shared/`.**
   - A game never imports from another game. If two games need the same code, move it to `shared/`.
   - `shared/` never imports from `games/`, `pages/` or `app/`.
2. **`sim/` is pure maths.** No React, no DOM, no `fetch`. Same input → same output.
   This keeps it easy to unit-test. Use `shared/sim/rng.ts` for randomness, so results can be replayed with a seed.
3. **Game state lives in the game's `store.ts`** (zustand), not spread across components.
   Components read from the store and call its actions.
4. **Use the shared types** in `shared/types.ts` (`MatchType`, `NoiseSettings`, `GameSettings`, `QUBITS`).
   Don't redefine them per game. The backend mirrors them in `app/schemas.py`. Keep the two in sync.
5. **Styles:** use the variables in `shared/theme/tokens.css`. A game only overrides its own accent
   (`--game-accent`) in `games/<game>/<game>.css`. No hard-coded colours.
6. **Backend:** routes in `app/api/` stay thin (validate, call the engine, return).
   All the logic goes in `app/engine/`.
7. **Every new sim/engine function gets a test:** `*.test.ts` next to the file (frontend),
   or `backend/tests/test_*.py` (backend).

### 7.5 File map

Status: ✅ done (base code), 🟡 started (placeholder that works), ⬜ empty file (to be written)

**App and pages: `frontend/src/`**

| File | What it is for | Status |
|---|---|---|
| `main.tsx` | Entry point: loads fonts and styles, renders `App` | ✅ |
| `app/App.tsx` | Picks the page for the current route | ✅ |
| `app/router.ts` | Small router: `useRoute()`, `navigate()` | ✅ |
| `pages/home/Home.tsx` | Home page: game cards + backend online/offline | ✅ |
| `pages/compare/CompareBoard.tsx` | Compare board: table of saved results | 🟡 |
| `pages/compare/compare.css` | Compare board styles | ⬜ |

**Treasure Hunt (Grover): `frontend/src/games/grover/`**

| File | What it is for | Status |
|---|---|---|
| `GroverGame.tsx` | Game page: setup screen, then the game | 🟡 |
| `store.ts` | Game state and actions | ⬜ |
| `grover.css` | Game accent colour and styles | ✅ |
| `components/Board.tsx` | The 2^n treasure chests | ⬜ |
| `components/ArrowView.tsx` | Amplitude arrows | ⬜ |
| `components/CoachCard.tsx` | Step-by-step hints | ⬜ |
| `components/RoundsPopup.tsx` | Success chance per round, sin²((2k+1)θ) | ⬜ |
| `sim/grover.ts` | State vector: oracle, diffusion, measure | ⬜ |
| `sim/bot.ts` | Classical linear search + check counter | ⬜ |

**Secret Code (Bernstein-Vazirani): `frontend/src/games/bv/`**

| File | What it is for | Status |
|---|---|---|
| `BvGame.tsx` | Game page: setup screen, then the game | 🟡 |
| `store.ts` | Game state and actions | ⬜ |
| `bv.css` | Game accent colour and styles | ✅ |
| `sim/bv.ts` | State vector: oracle `s·x mod 2`, recover `s` in one query | ⬜ |
| `sim/bot.ts` | Classical solver: one query per bit (n queries) | ⬜ |
| `components/` | Add this game's screen pieces here | ⬜ |

**Melody Detective (QFT): `frontend/src/games/qft/`**

| File | What it is for | Status |
|---|---|---|
| `QftGame.tsx` | Game page: setup screen, then the game | 🟡 |
| `store.ts` | Game state and actions | ⬜ |
| `qft.css` | Game accent colour and styles | ✅ |
| `components/Waveform.tsx` | Input signal waveform | ⬜ |
| `components/Spectrum.tsx` | Frequency spectrum (classical vs quantum) | ⬜ |
| `components/Layers.tsx` | QFT circuit layers, step by step | ⬜ |
| `components/VoiceRecorder.tsx` | Record the player's voice (microphone) | ⬜ |
| `sim/qft.ts` | Complex state vector: H, controlled-phase, SWAP | ⬜ |
| `sim/bot.ts` | Classical DFT and FFT + step counters | ⬜ |

**Shared: `frontend/src/shared/`**

| File | What it is for | Status |
|---|---|---|
| `types.ts` | Shared types and constants | ✅ |
| `sim/noise.ts` | Bit flip, phase flip, depolarizing, readout (all games) | ⬜ |
| `sim/circuit.ts` | Circuit model (gates + layers) for drawing/exporting | ⬜ |
| `sim/qiskitExport.ts` | Turn a played circuit into Qiskit code | ⬜ |
| `sim/rng.ts` (+ test) | Seeded random numbers | ✅ |
| `store/profile.ts` | XP, rank, results (localStorage) | ✅ |
| `api/client.ts` | `api.get` / `api.post` to the backend | ✅ |
| `theme/tokens.css` | Colours, fonts, spacing | ✅ |
| `theme/base.css` | Base styles: cards, buttons, forms, table | ✅ |
| `ui/Shell.tsx` | Top bar + page layout | ✅ |
| `ui/Link.tsx` | Navigation link without page reload | ✅ |
| `ui/GameSetup.tsx` | Settings panel shown before every game | ✅ |
| `ui/MatchSelect.tsx` | You vs Quantum / Bot vs Quantum / all three | ✅ |
| `ui/QubitPicker.tsx` | 6-10 qubits slider | ✅ |
| `ui/NoiseSelect.tsx` | Noise type + strength | ✅ |
| `ui/ComingSoon.tsx` | Temporary screen after Start (delete when games are built) | ✅ |
| `ui/ResultModal.tsx` | End-of-game result: user vs bot vs quantum, ideal vs noisy | ⬜ |
| `ui/CircuitView.tsx` | Draws a circuit | ⬜ |
| `ui/Stepper.tsx` | Step back/forward through a circuit | ⬜ |
| `ui/Intro.tsx` | Story intro screen | ⬜ |
| `ui/Menu.tsx` | In-game menu | ⬜ |
| `ui/Lamp.tsx` | Small status light | ⬜ |
| `ui/audio.ts` | Sound effects (Web Audio API) | ⬜ |
| `ui/format.ts` | Number/percent formatting | ⬜ |

**Frontend tests: `frontend/e2e/`**

| File | What it is for | Status |
|---|---|---|
| `smoke.spec.ts` | Opens every game and presses Start | ✅ |

**Backend: `backend/`**

| File | What it is for | Status |
|---|---|---|
| `app/main.py` | App, CORS, `/api/health`, mounts routers | ✅ |
| `app/schemas.py` | Request/response models | ✅ |
| `app/api/grover.py` | `POST /api/grover` (returns 501 for now) | 🟡 |
| `app/api/bv.py` | `POST /api/bv` (returns 501 for now) | 🟡 |
| `app/api/qft.py` | `POST /api/qft` (returns 501 for now) | 🟡 |
| `app/engine/numpy_sim.py` | NumPy state vector, step-by-step amplitudes | ⬜ |
| `app/engine/circuits.py` | Qiskit circuits for Grover, BV, QFT | ⬜ |
| `app/engine/qiskit_sim.py` | Run circuits on Aer, with noise | ⬜ |
| `app/engine/noise.py` | Noise models matching the frontend's 5 types | ⬜ |
| `app/engine/classical.py` | Classical solvers + step counts | ⬜ |
| `tests/conftest.py` | Shared `client` test fixture | ✅ |
| `tests/test_health.py`, `tests/test_api.py` | Health + route checks | ✅ |
| `tests/test_numpy_sim.py` | NumPy simulator tests | ⬜ |
| `tests/test_algorithms.py` | Grover probability formula, BV returns `s` | ⬜ |
| `tests/test_vs_qiskit.py` | NumPy and Qiskit agree (ideal case) | ⬜ |

### 7.6 How to build a game (checklist)

Work inside `games/<game>/`, in this order:

1. **Quantum sim** in `sim/<game>.ts` + `sim/<game>.test.ts`. Get the maths right and tested first.
2. **Bot** in `sim/bot.ts`, with a step counter. Test the counts.
3. **Noise**: make the sim accept `NoiseSettings` and use `shared/sim/noise.ts`.
4. **Store** in `store.ts`: holds the settings, the current state and actions (start, step, measure, finish).
5. **Screens** in `components/`: then replace `<ComingSoon>` in `<Game>Game.tsx` with the real game.
6. **Result**: show `shared/ui/ResultModal.tsx` and call `useProfile().addResult(...)`.
7. **Backend (optional)**: engine function in `backend/app/engine/`, wire it in `backend/app/api/<game>.py`,
   add tests in `backend/tests/`.
8. **E2E**: extend `frontend/e2e/smoke.spec.ts` to play through the game.

### 7.7 Where does new code go? (quick answer)

| I am writing... | Put it in |
|---|---|
| Anything that belongs to one game | `frontend/src/games/<game>/` |
| ...a screen piece for that game | `frontend/src/games/<game>/components/` |
| ...maths or the bot for that game | `frontend/src/games/<game>/sim/` |
| Something two or more games use | `frontend/src/shared/` |
| A non-game page | `frontend/src/pages/<page>/` + a route in `app/router.ts` and `app/App.tsx` |
| A new API endpoint | `backend/app/api/` (+ models in `backend/app/schemas.py`) |
| Backend simulation/Qiskit logic | `backend/app/engine/` |
| Docs, report notes | `docs/` |

### 7.8 Folder tree

```
QuantumPlayground/
├── frontend/
│   ├── public/                 static assets (favicon)
│   ├── e2e/                    Playwright browser tests
│   ├── src/
│   │   ├── main.tsx
│   │   ├── app/                App.tsx, router.ts
│   │   ├── games/
│   │   │   ├── grover/         Treasure Hunt     (GroverGame, store, css, components/, sim/)
│   │   │   ├── bv/             Secret Code       (BvGame, store, css, sim/)
│   │   │   └── qft/            Melody Detective  (QftGame, store, css, components/, sim/)
│   │   ├── pages/
│   │   │   ├── home/           Home.tsx
│   │   │   └── compare/        CompareBoard.tsx
│   │   └── shared/
│   │       ├── api/            backend client
│   │       ├── sim/            noise, circuit, qiskitExport, rng
│   │       ├── store/          profile
│   │       ├── theme/          tokens.css, base.css
│   │       ├── ui/             reusable components
│   │       └── types.ts
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts          dev server + /api proxy to :8000
│   ├── vitest.config.ts
│   └── playwright.config.ts
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── schemas.py
│   │   ├── api/                grover.py, bv.py, qft.py
│   │   └── engine/             numpy_sim, circuits, qiskit_sim, noise, classical
│   ├── tests/
│   ├── pytest.ini
│   ├── requirements.txt
│   └── requirements-dev.txt
└── docs/
    ├── project-status.md       requirements and open questions
    └── tech-stack.md           stack and roadmap
```

---

## 8. Adding libraries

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

---

## 9. Troubleshooting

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

## Docs

- [Task plan (who does what)](task.md)
- [Backlog (every task, with status)](backlog.md)
- [Project status and requirements](docs/project-status.md)
- [Tech stack and architecture](docs/tech-stack.md)
