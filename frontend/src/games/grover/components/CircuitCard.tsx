// Grover: tabbed sidebar card with the live maths, a histogram, the player's circuit (shared CircuitDiagram) and the matching Qiskit code.
// The code mirrors backend/app/engine/games/grover.py.

import { useState, type ReactNode } from "react";
import CircuitDiagram, { type DiagramStep } from "../../../shared/ui/CircuitDiagram";
import { bin } from "../../../shared/ui/format";
import type { GroverOp } from "../store";

interface Props {
  n: number;
  ops: GroverOp[];
  labels: Record<GroverOp, string>;
  /** null while the treasure is hidden (match): the code then doesn't reveal it. */
  target: number | null;
  calls: number;
  /** Content of the Maths tab (live numbers from the game). */
  children: ReactNode;
  /** Content of the Histogram tab. */
  histogram: ReactNode;
}

/** Qiskit code that builds the same circuit the backend runs. */
export function qiskitCode(n: number, ops: GroverOp[], target: number | null): string {
  return [
    "from qiskit import QuantumCircuit",
    "",
    `n = ${n}`,
    target === null ? "target = ...  # hidden until you find it" : `target = 0b${bin(target, n)}  # chest ${target}`,
    "",
    "def mcz(qc):  # phase flip of |11...1>",
    "    qc.h(n - 1)",
    "    qc.mcx(list(range(n - 1)), n - 1)",
    "    qc.h(n - 1)",
    "",
    "def oracle(qc):  # flip the sign of |target>",
    "    zeros = [q for q in range(n) if not (target >> q) & 1]",
    "    if zeros: qc.x(zeros)",
    "    mcz(qc)",
    "    if zeros: qc.x(zeros)",
    "",
    "def diffuser(qc):  # reflect about the mean",
    "    qc.h(range(n))",
    "    qc.x(range(n))",
    "    mcz(qc)",
    "    qc.x(range(n))",
    "    qc.h(range(n))",
    "",
    "qc = QuantumCircuit(n)",
    "qc.h(range(n))",
    ...ops.map((op) => (op === "measure" ? "qc.measure_all()" : `${op}(qc)`)),
  ].join("\n");
}

const TABS = [
  { id: "maths", label: "Maths" },
  { id: "histogram", label: "Histogram" },
  { id: "circuit", label: "Circuit" },
  { id: "code", label: "Code" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function CircuitCard({ n, ops, labels, target, calls, children, histogram }: Props) {
  const [tab, setTab] = useState<Tab>("maths");
  const steps: DiagramStep[] = [
    { kind: "each", label: "H" },
    ...ops.map((op): DiagramStep => (op === "measure" ? { kind: "measure" } : { kind: "block", label: labels[op], tone: op === "oracle" ? "gold" : "wood" })),
  ];

  return (
    // lg: the card takes exactly the sidebar's leftover height, so each tab scrolls inside it, not the sidebar.
    <div className="card gap-2 p-4 lg:min-h-0 lg:flex-1">
      <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Maths, histogram, circuit and code">
        {TABS.map((t) => (
          <button key={t.id} id={`grover-tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls="grover-tabpanel" className={`btn h-8 px-1 text-xs ${tab === t.id ? "pri" : "ghost"}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div id="grover-tabpanel" role="tabpanel" aria-labelledby={`grover-tab-${tab}`} className="flex min-h-0 flex-col gap-2 lg:flex-1">
        {tab === "maths" || tab === "histogram" ? (
          // safe center: the dial + numbers sit mid-card, but scroll from the top when the card is short.
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto [justify-content:safe_center] motion-safe:animate-fade lg:flex-1">{tab === "maths" ? children : histogram}</div>
        ) : (
          <>
            <span className="text-xs text-ink-soft">{calls} oracle call{calls === 1 ? "" : "s"}</span>
            {tab === "code" ? (
              <pre className="m-0 max-h-72 min-h-0 overflow-auto rounded-lg lg:max-h-none lg:flex-1 bg-glass-2 p-3 font-mono text-[11.5px] leading-snug text-glass-t motion-safe:animate-fade" aria-label="Qiskit code for this circuit">
                <code>{qiskitCode(n, ops, target)}</code>
              </pre>
            ) : (
              <CircuitDiagram qubits={n} steps={steps} className="lg:flex-1" />
            )}
          </>
        )}
      </div>
    </div>
  );
}
