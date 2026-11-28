// Shared UI: CircuitView. The user's circuit as a ribbon of gate tokens.

import type { ReactNode } from "react";
import type { CircuitToken } from "../sim/circuit";
import "./ui.css";

interface Props {
  tokens: CircuitToken[];
  /** Shown when there are no tokens yet, e.g. "empty · all qubits |0⟩". */
  empty?: string;
  /** Right-aligned note, e.g. "3 oracle calls". */
  note?: ReactNode;
}

export default function CircuitView({ tokens, empty = "empty", note }: Props) {
  return (
    <div className="ribbon" aria-label="Circuit">
      <span className="lab">Circuit</span>
      {tokens.length === 0 ? (
        <span className="muted">{empty}</span>
      ) : (
        tokens.map((t, i) => (
          <span key={i} className={t.on ? "tok on" : "tok"}>
            {t.label}
          </span>
        ))
      )}
      <span className="sp" />
      {note !== undefined && <span className="muted">{note}</span>}
    </div>
  );
}
