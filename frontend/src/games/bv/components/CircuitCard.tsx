// BV: tabbed card with the live maths, a histogram, the player's circuit (shared CircuitDiagram) and the matching Qiskit code.
// Same layout as Treasure Hunt's CircuitCard. The code mirrors backend/app/engine/games/bv.py.

import { useState, type ReactNode } from "react";
import CircuitDiagram, { type DiagramStep } from "../../../shared/ui/CircuitDiagram";
import type { BvOp } from "../store";

interface Props {
  n: number;
  ops: BvOp[];
  labels: Record<BvOp, string>;
  /** null while the secret is hidden (match): the code then doesn't reveal it. */
  secret: string | null;
  calls: number;
  /** Content of the Maths tab (live numbers from the game). */
  children: ReactNode;
  /** Content of the Histogram tab. */
  histogram: ReactNode;
}

/** Qiskit code that builds the same circuit the backend runs. Short lines so it fits the card. */
export function qiskitCode(n: number, ops: BvOp[], secret: string | null): string {
  return [
    "from qiskit import QuantumCircuit",
    "",
    `n = ${n}`,
    secret === null ? 'secret = "..."  # hidden' : `secret = "${secret}"`,
    "",
    "def h_all(qc):  # inputs only",
    "    qc.h(range(n))",
    "",
    "def oracle(qc):  # s.x mod 2",
    "    for q in range(n):  # q0 = last bit",
    '        if secret[-1 - q] == "1":',
    "            qc.cx(q, n)",
    "",
    "qc = QuantumCircuit(n + 1, n)",
    "qc.x(n); qc.h(n)  # helper in |->",
    ...ops.map((op) => (op === "measure" ? "qc.measure(range(n), range(n))" : `${op}(qc)`)),
  ].join("\n");
}

const TABS = [
  { id: "maths", label: "Maths" },
  { id: "histogram", label: "Histogram" },
  { id: "circuit", label: "Circuit" },
  { id: "code", label: "Code" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function CircuitCard({ n, ops, labels, secret, calls, children, histogram }: Props) {
  const [tab, setTab] = useState<Tab>("maths");
  const steps = ops.map((op): DiagramStep => (op === "measure" ? { kind: "measure" } : op === "h_all" ? { kind: "each", label: "H" } : { kind: "block", label: labels[op], tone: "gold" }));

  return (
    // lg: the card takes exactly the leftover height, so each tab scrolls inside it.
    <div className="card gap-2 p-4 lg:min-h-0 lg:flex-1">
      <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Maths, histogram, circuit and code">
        {TABS.map((t) => (
          <button key={t.id} id={`bv-tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls="bv-tabpanel" className={`btn h-8 px-1 text-xs ${tab === t.id ? "pri" : "ghost"}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div id="bv-tabpanel" role="tabpanel" aria-labelledby={`bv-tab-${tab}`} className="flex min-h-0 flex-col gap-2 lg:flex-1">
        {tab === "maths" || tab === "histogram" ? (
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto [justify-content:safe_center] motion-safe:animate-fade lg:flex-1">{tab === "maths" ? children : histogram}</div>
        ) : (
          <>
            <span className="text-xs text-ink-soft">
              {calls} oracle call{calls === 1 ? "" : "s"} · helper qubit q{n} starts in |−⟩
            </span>
            {tab === "code" ? (
              <pre className="m-0 max-h-72 min-h-0 overflow-auto rounded-lg bg-glass-2 p-3 font-mono text-[11.5px] leading-snug text-glass-t motion-safe:animate-fade lg:max-h-none lg:flex-1" aria-label="Qiskit code for this circuit">
                <code>{qiskitCode(n, ops, secret)}</code>
              </pre>
            ) : (
              <CircuitDiagram qubits={n} steps={steps} ancilla className="lg:flex-1" />
            )}
          </>
        )}
      </div>
    </div>
  );
}
