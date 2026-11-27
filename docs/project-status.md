# Quantum Playground: Status and Next Steps

Browser games that teach quantum algorithms. This file has two parts:

1. **Current state**: what is built now (all in `frontend/`).
2. **Teacher review requirements**: what must be added next.

---

## 1. Current state

### Overview
- Stack: Vite, React, TypeScript, zustand, plain CSS, Vitest, Playwright.
- Everything is simulated **in the browser** with a state-vector simulator. There is no server and no real quantum hardware.
- A `backend/` folder (FastAPI + Qiskit) exists, but the frontend does not depend on it.
- Nothing is committed yet. Only the `init` commit exists, and all the work below is uncommitted.

### Games and routes

| Route | Game | Status |
|---|---|---|
| `/` | Home | Done |
| `/game1` | **Treasure Hunt** (Grover search). Modes: Learn, Watch, Hunt, Sandbox | Playable |
| `/game2` | Bernstein-Vazirani | **Not built**, "Coming soon" placeholder |
| `/game3` | **Melody Detective** (QFT). Stages: Classical ears, Quantum ears, The storm | Playable |
| `/compare` | Compare board: classical vs quantum cost, plus the player's own results | Done |

### Quantum simulation (real, not fake data)
- **Grover** (`src/sim/grover.ts`): real-valued state vector of 2^n amplitudes. It applies the superposition, the oracle phase flip and inversion about the mean. Measurement samples from the squared amplitudes. The closed-form chance is sin²((2k+1)θ).
- **QFT** (`src/sim/qft.ts`): full complex state vector with H, controlled-phase, SWAP and Pauli gates, applied layer by layer.
- **Noise** (`src/sim/noise.ts`): textbook Pauli models: bit flip, phase flip, depolarizing, and readout error. Strengths are 2%, 5% and 10% (`NOISE_STRENGTHS`). Noise is wired into the Grover and QFT stores. The Grover default is `noise: null`, and QFT defaults to depolarizing at 5%.
- **Qiskit export** (`src/sim/qiskitExport.ts`): exports the played circuit as Qiskit code. A cross-check (`scripts/check_qiskit.py`) runs that code in Qiskit Aer. The README reports a worst probability difference of 1.6e-14 over 12 cases.

### Current opponents
- **Grover Hunt mode:** a "rival" searches chests one by one (a classical-style search) while a tide timer runs.
- **QFT:** the player can run a classical DFT or FFT "bot" to compare step counts.
- **There is no player-selectable opponent setup.** The player cannot choose who competes against whom.

### Qubit counts today
- Grover and QFT default to **n = 7** qubits.
- Grover offers up to about 10 qubits (the result screen stops offering "harder" at n = 10).
- The minimum offered is **not yet confirmed**. Check the menus against the new requirement (see 2.2).

### Testing
- Vitest: simulator maths, circuit model, Qiskit export text, game rules.
- Playwright: plays every game at 1280x800. It fails on off-screen buttons, covered buttons, or console errors, and saves screenshots to `e2e/screenshots/`.

---

## 2. New requirements

### 2.1 Choose the match type (new feature)
Before each game starts, the player picks **who competes**. "Bot" means the **classical computer** (classical algorithm), not a game character.

| Option | Competitors | What the player does |
|---|---|---|
| **User vs Quantum** | The human against the quantum algorithm | The player solves it by hand (classical thinking) |
| **Bot vs Quantum** | The classical algorithm against the quantum algorithm | Spectator mode: the player watches and sees the cost gap |
| **User vs Bot vs Quantum** | All three at once | The human, a classical algorithm and the quantum algorithm race |

Requirements:
- A mode-select screen is shown before each of the 3 games, in the same style as the existing menu.
- The bot is a **real classical algorithm** for that game, and its cost is counted:
  - Grover: classical linear search, about N/2 checks on average (N checks worst case).
  - Bernstein-Vazirani: classical queries, n queries, one per bit. Quantum needs 1 query.
  - QFT: classical DFT, O(N²) steps, with FFT, O(N log N), as a stronger bot option.
- The quantum side keeps using the existing state-vector simulator. The result screen compares **steps/queries** and the **success rate** for every competitor.
- The result is saved to the profile and shown on the Compare board, by match type.
- This replaces the current fixed rival (Grover) and the optional DFT/FFT buttons (QFT) as the main way to compare.

### 2.2 Qubit count: at least 6 to 7 qubits in all 3 games
- Every game must offer **at least 6 to 7 qubits**. At 3 to 4 qubits the quantum advantage is too small to see.
- Proposal: minimum n = 6, default n = 7, and a selectable range of 6 to 10. The range needs a performance check, because the simulator allocates 2^n amplitudes.
- Check the current Learn and Watch menus and raise any option below 6.
- Game 2 must be built to meet this too (Bernstein-Vazirani with a 6 to 7 bit or longer hidden string).

### 2.3 Noise: the user chooses the noise type
- Add a **noise selector** to all 3 games (Grover and QFT already have part of this). Every game must offer these choices:
  - None (ideal)
  - Bit flip (X error)
  - Phase flip (Z error)
  - Depolarizing (random X, Y or Z)
  - Readout error (the final reading flips a bit)
- Add a **strength selector** (for example low, medium, high, matching the existing 2%, 5% and 10%).
- Show **ideal and noisy results side by side** so the player sees how much noise hurts the quantum side. This is clearest in "Bot vs Quantum".
- Keep the honesty note already in the code: these are textbook noise models, not a model of one specific device.
- The Qiskit export must include the chosen noise model. The Qiskit cross-check must cover noisy cases.
- Optional stretch: device-style noise presets (the tech-stack doc mentions `qiskit-ibm-runtime` fake backends). This would need the backend.

### 2.4 Game 3 (Melody Detective, QFT): the user adds their own voice
Today the game uses built-in tunes. Let the player bring their own sound instead.

- **Input options:**
  - Record from the microphone (browser `getUserMedia`, a few seconds, with a clear record/stop/replay UI).
  - Optional: hum or sing a single note, or upload a short audio file.
- **Pipeline:** the recording becomes a short clip, which is down-sampled to N = 2^n points (n = 6 to 10, same as 2.2). The clip is then loaded as the signal for the existing waveform, DFT/FFT bot and QFT code.
  1. Capture the audio with the Web Audio API (`AudioContext`, `AnalyserNode` or `MediaRecorder`).
  2. Pick a short stable window (for example 0.1 to 0.5 s) and apply a Hann window to reduce edge effects.
  3. Low-pass filter and resample to N points. Normalise it to a unit vector so it can serve as the quantum state amplitudes.
  4. Show the player the waveform, the classical spectrum (bot) and the QFT result side by side.
- **Honest limits to show in the UI:**
  - With N = 64 to 1024 points the frequency resolution is coarse, so the game will find the **strongest few frequencies** of the voice, not a full voice analysis.
  - Real voices are not clean single tones. The QFT result will show several peaks (the pitch plus harmonics). Say so in the game text.
  - Loading classical audio data into a quantum state is a real research cost. The simulator just sets the amplitudes, so the game must state this and not claim real hardware speed-up.
- **Fits with the other requirements:** works with all 3 match types (the user, the bot and the quantum side all analyse the same recording) and with the noise selector (noise is applied to the quantum run, and the player sees how the peaks degrade).
- **Practical notes:** microphone access needs `localhost` or HTTPS and a user permission prompt. Handle "permission denied" and "no microphone" gracefully. Playwright tests should use a fake audio device (Chromium flag `--use-fake-device-for-media-stream`) or a fixture audio file.
- **Privacy:** keep the recording in the browser only (no upload, no saving), and say so on screen.

### 2.5 Interface update (same concept)
The current interface must be **updated and refreshed, but the concept stays the same**.

- **Keep:** the game-like, playful feel and the story framing (Treasure Hunt, Melody Detective), the learn-by-playing flow, the XP/rank profile, and the Compare board idea (classical vs quantum cost).
- **Update:** the look and layout of the screens, so that the new features fit in naturally:
  - The match-type selector (2.1), the qubit-count picker (2.2) and the noise selector (2.3) need a clear, consistent place in each game's menu. They should not be bolted on.
  - The voice recorder (2.4) needs its own panel in Game 3.
  - The results and Compare board must show up to three competitors (user, bot, quantum), and ideal vs noisy results.
- **Same rules as now:** use one shared design (`src/theme/tokens.css`) for all 3 games, so Game 2 looks like Games 1 and 3. Keep the Playwright layout checks passing at 1280x800 (no off-screen or covered buttons, no console errors), and review the new screenshots after each change.
- **Not in scope:** changing the games' core idea, story or mechanics. This is a visual and UX refresh only.
- **Open detail:** the exact new look (colours, layout, any design mock-ups) is not decided yet. Agree on it with the teacher or team before restyling.

---

## 3. Work breakdown (suggested order)

1. **Shared types and store:** add `matchType` (`user-quantum` | `bot-quantum` | `user-bot-quantum`) and a shared noise-settings type used by all games.
2. **Classical bots:** one classical solver with a step counter per game (Grover search, BV queries, DFT/FFT). Unit-test the counts.
3. **Mode-select screen:** a new `ui/` component used by every game.
4. **Rework the Grover game** for the 3 match types, a 6 to 10 qubit range, and the noise selector.
5. **Rework the QFT game** the same way.
6. **Build Game 2** (Bernstein-Vazirani) from scratch with the same match types, qubit range and noise.
6b. **Voice input for Game 3:** a recorder component, the resample-and-normalise step (unit-tested with synthetic sine waves), and a UI to pick built-in tune or own voice.
6c. **Interface update:** refresh the shared theme and screens (same concept), and fit the new selectors and the voice panel into the design.
7. **Result and Compare board:** record results by match type, and show ideal vs noisy.
8. **Tests:** Vitest for bots and noise, Playwright for every match type and qubit range, a Qiskit cross-check for noisy cases and BV.
9. **Commit** the work in logical chunks.

## 4. Open questions for the teacher or team
- In "User vs Bot vs Quantum", should all three run in real time (a race), or take turns?
- Should the quantum side always be the simulator, or should the backend (Qiskit) be used for noisy runs?
- What is the qubit upper limit? 10 is easy in the browser, and 12 or more may need optimization.
