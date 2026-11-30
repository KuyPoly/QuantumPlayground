// QFT: tabbed sidebar card with the live maths, the player's circuit gate by gate (QftCircuit) and the matching Qiskit code.
// The code mirrors backend/app/engine/games/qft.py.

import { useState, type ReactNode } from "react";
import type { QftOp } from "../store";
import QftCircuit from "./QftCircuit";

interface Props {
  n: number;
  ops: QftOp[];
  /** null while the tune is hidden (match): the code then doesn't reveal it. */
  notes: number[] | null;
  /** Gates in the player's circuit so far (null before the backend answers). */
  gates: number | null;
  /** Content of the Maths tab (live numbers from the game). */
  children: ReactNode;
}

/** Qiskit code that builds the same circuit the backend runs. */
export function qiskitCode(n: number, ops: QftOp[], notes: number[] | null): string {
  let layer = 0;
  return [
    "import numpy as np",
    "from qiskit import QuantumCircuit",
    "from qiskit.circuit.library import StatePreparation",
    "",
    `n = ${n}`,
    "N = 2 ** n",
    notes === null ? "notes = ...  # hidden until you measure" : `notes = [${notes.join(", ")}]`,
    "",
    "def tune(qc):  # load the wave into the amplitudes",
    "    t = np.arange(N)",
    "    wave = sum(np.cos(2 * np.pi * k * t / N) for k in notes)",
    "    qc.append(StatePreparation(wave / np.linalg.norm(wave)), range(n))",
    "",
    "def qft_layer(qc, layer):  # H, then phases to the lower qubits",
    "    j = n - 1 - layer",
    "    qc.h(j)",
    "    for m in reversed(range(j)):",
    "        qc.cp(np.pi / 2 ** (j - m), j, m)",
    "",
    "def swap(qc):  # reverse the qubit order",
    "    for i in range(n // 2):",
    "        qc.swap(i, n - 1 - i)",
    "",
    "qc = QuantumCircuit(n)",
    "tune(qc)",
    ...ops.map((op) => (op === "measure" ? "qc.measure_all()" : op === "swap" ? "swap(qc)" : `qft_layer(qc, ${layer++})`)),
  ].join("\n");
}

const TABS = [
  { id: "maths", label: "Maths" },
  { id: "circuit", label: "Circuit" },
  { id: "code", label: "Code" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function CircuitCard({ n, ops, notes, gates, children }: Props) {
  const [tab, setTab] = useState<Tab>("maths");

  return (
    // lg: the card takes exactly the sidebar's leftover height, so each tab scrolls inside it, not the sidebar.
    <div className="card gap-2 p-4 lg:min-h-0 lg:flex-1">
      <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Maths, circuit and code">
        {TABS.map((t) => (
          <button key={t.id} id={`qft-tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls="qft-tabpanel" className={`btn h-8 px-2 text-xs ${tab === t.id ? "pri" : "ghost"}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div id="qft-tabpanel" role="tabpanel" aria-labelledby={`qft-tab-${tab}`} className="flex min-h-0 flex-col gap-2 lg:flex-1">
        {tab === "maths" ? (
          // safe center: the numbers sit mid-card, but scroll from the top when the card is short.
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto [justify-content:safe_center] motion-safe:animate-fade lg:flex-1">{children}</div>
        ) : (
          <>
            <span className="text-xs text-ink-soft">{gates === null ? "…" : gates} gate{gates === 1 ? "" : "s"} · the tune loading is not counted</span>
            {tab === "code" ? (
              <pre className="m-0 max-h-72 min-h-0 overflow-auto rounded-lg lg:max-h-none lg:flex-1 bg-glass-2 p-3 font-mono text-[11.5px] leading-snug text-glass-t motion-safe:animate-fade" aria-label="Qiskit code for this circuit">
                <code>{qiskitCode(n, ops, notes)}</code>
              </pre>
            ) : (
              <QftCircuit n={n} ops={ops} className="lg:flex-1" />
            )}
          </>
        )}
      </div>
    </div>
  );
}
