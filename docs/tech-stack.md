# Quantum Playground: Tech Stack

Learn quantum algorithms by playing them. Three games (Grover's Search, Bernstein-Vazirani, Quantum Fourier Transform), each raced against a classical solver, with an ideal and a **noisy** quantum simulator.

> Game design, story and gameplay flow: see `../README.md`.
> This file covers the **tech stack, architecture, setup and roadmap**.

---

## 1. Stack at a glance

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | **React 18 + Vite** | State-heavy, interactive games; fast dev server |
| Language (FE) | **TypeScript** (optional: plain JS is fine) | Catches shape mismatches with API data |
| Styling | **Tailwind CSS** | Quick, consistent UI |
| Animation | **Framer Motion** | Bar morphing, gate highlighting, chest glow |
| Charts | **Recharts** (or Plotly.js) | Complexity curves and shot histograms |
| Audio | **Web Audio API** | Melody Detective tones (no library needed) |
| Backend | **FastAPI** + **Uvicorn** | Light Python API, auto docs at `/docs` |
| Validation | **Pydantic** | Request/response models (ships with FastAPI) |
| Step-by-step engine | **NumPy** | Own state-vector simulator, gate-by-gate amplitudes |
| Quantum / noisy sim | **Qiskit** + **qiskit-aer** | Shot-based runs, noise models, circuit data |
| Device noise presets | **qiskit-ibm-runtime** fake backends | Realistic IBM calibration noise, offline and free |
| Testing | **pytest** (backend), **Vitest** (frontend) | Cross-check NumPy vs Qiskit |
| Version control | **Git** + GitHub | |
| Deployment (optional) | Vercel/Netlify (FE), Render (BE) | Free tiers |

Not used: Django (no database, users or auth needed) and Streamlit (too limited for game-style interaction).

---

## 2. Architecture

```
 Browser (React)                         Server (FastAPI)
+----------------------+   JSON/HTTP   +--------------------------------+
| Game UI              | ------------> | /api/grover  /api/bv  /api/qft |
| Circuit view         |               |                                |
| Probability bars     | <------------ |  engine/numpy_sim.py  (ideal,  |
| Race panel + charts  |  amplitudes   |       step-by-step amplitudes) |
| Noise slider         |  + histogram  |  engine/qiskit_sim.py (shots,  |
| Web Audio (QFT)      |               |       noise models)            |
+----------------------+               |  engine/noise.py (presets)     |
                                       +--------------------------------+
```

**Two engines, one purpose each:**

| Engine | Used for | Noise |
|--------|----------|-------|
| `numpy_sim.py` | Animated step-by-step view: amplitudes after every gate | Ideal |
| `qiskit_sim.py` (Aer) | Shot-based results, histograms, noisy runs | Ideal, custom, or fake-backend |

In the noise-free case both must agree. A pytest check compares them, and the result goes in the report as validation.

---

## 3. Simulation and noise

| Feature | Implementation |
|---------|----------------|
| Gates | H, X, Z, CNOT, controlled-phase, oracle, diffusion, QFT |
| Measurement | Shot-based sampling (default 1024 shots) |
| Gate errors | `depolarizing_error` after 1- and 2-qubit gates |
| Readout errors | `ReadoutError` (bit-flip probability) |
| Decoherence | `thermal_relaxation_error` (T1/T2) |
| Realistic device | `FakeSherbrooke` etc. from `qiskit-ibm-runtime` |
| Exact noise | Aer `method="density_matrix"` (limit about 10-12 qubits) |
| Real hardware (optional) | IBM Quantum free tier via `qiskit-ibm-runtime` |

**Noise presets** (in `noise.py`): `ideal`, `low` (about 0.1% gate error), `medium` (about 1%), `high` (about 5%), `fake_device`. The UI noise slider maps to these.

**Qubit limits:** Grover up to 6, Bernstein-Vazirani up to 8, QFT up to 6.

> Report note: this is a **classical simulation** of quantum behaviour. The games count queries and gate steps, not wall-clock time.

---

## 4. Project structure

```
Quantum Playground/
├── README.md                  # this file
├── backend/
│   ├── requirements.txt
│   ├── main.py                # FastAPI app, CORS, router mounting
│   ├── api/
│   │   ├── grover.py          # POST /api/grover
│   │   ├── bv.py              # POST /api/bv
│   │   └── qft.py             # POST /api/qft
│   ├── engine/
│   │   ├── numpy_sim.py       # state vector, gates, measurement
│   │   ├── circuits.py        # Grover / BV / QFT builders (Qiskit)
│   │   ├── qiskit_sim.py      # Aer runs with noise
│   │   ├── noise.py           # noise presets
│   │   └── classical.py       # classical bots, DFT/FFT op counters
│   └── tests/
│       ├── test_numpy_sim.py
│       ├── test_vs_qiskit.py  # NumPy == Qiskit (ideal)
│       └── test_algorithms.py # Grover prob = sin²((2k+1)θ), BV returns s
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── api/client.ts      # fetch wrappers for the backend
│       ├── components/
│       │   ├── CircuitView.tsx
│       │   ├── ProbabilityBars.tsx
│       │   ├── RacePanel.tsx
│       │   ├── ComplexityChart.tsx
│       │   ├── NoiseSlider.tsx
│       │   └── ResultsTable.tsx
│       ├── games/
│       │   ├── Grover.tsx     # Treasure Hunt
│       │   ├── BernsteinVazirani.tsx  # Secret Code
│       │   └── QFT.tsx        # Melody Detective (+ Web Audio)
│       └── App.tsx
└── docs/
    ├── report.md
    └── slides/
```

---

## 5. API sketch

| Endpoint | Request | Response |
|----------|---------|----------|
| `POST /api/grover` | `{ n_qubits, marked: [..], iterations, noise, shots }` | `{ steps: [{gate, amplitudes}], probs, histogram, oracle_calls }` |
| `POST /api/bv` | `{ secret, noise, shots }` | `{ steps, histogram, queries: 1, classical_queries: n }` |
| `POST /api/qft` | `{ n_qubits, signal \| notes, noise, shots }` | `{ steps, input_amps, output_probs, histogram, gate_count }` |
| `GET /api/noise-presets` | - | list of presets |

`steps` comes from the NumPy engine (for animation). `histogram` comes from Qiskit Aer (for the results screen).

---

## 6. Setup

**Prerequisites:** Python 3.11+, Node.js 20+, Git.

```bash
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows (PowerShell/cmd)
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# API docs: http://localhost:8000/docs

# Frontend (new terminal)
cd frontend
npm install
npm run dev
# App: http://localhost:5173
```

**`backend/requirements.txt`**
```
fastapi
uvicorn[standard]
pydantic
numpy
qiskit
qiskit-aer
qiskit-ibm-runtime
pytest
```

**Frontend packages**
```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install framer-motion recharts
npm install -D tailwindcss vitest
```

---

## 7. Roadmap

1. **Engine:** NumPy state-vector simulator, with tests (Grover probability formula, BV returns `s`).
2. **Qiskit layer:** circuits, Aer runs, noise presets, and the NumPy vs Qiskit cross-check.
3. **API:** FastAPI endpoints for BV first (simplest), then Grover, then QFT.
4. **Frontend shell:** landing page, shared layout, bars, circuit view, race panel.
5. **Games:** BV, then Grover, then QFT with audio.
6. **Noise UI and charts:** noise slider, ideal vs noisy vs fake-device comparison, complexity curves.
7. **Polish, deploy, report and slides.**

---

## 8. Deliverables

- [ ] Working app (3 games + backend engines)
- [ ] Test suite including the NumPy vs Qiskit validation
- [ ] Report (theory, design, implementation, noise results, limitations)
- [ ] Presentation slides
- [x] Tech stack README (this file)

## 9. References

- Nielsen & Chuang, *Quantum Computation and Quantum Information*
- Qiskit documentation and Textbook (Grover, Bernstein-Vazirani, QFT)
- Qiskit Aer noise models: https://qiskit.github.io/qiskit-aer/
- FastAPI: https://fastapi.tiangolo.com
- React: https://react.dev
