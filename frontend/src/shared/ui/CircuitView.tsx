// Shared UI: CircuitView. The user's circuit as a ribbon of gate tokens.

import type { ReactNode } from "react";
import type { CircuitToken } from "../sim/circuit";

interface Props {
  tokens: CircuitToken[];
  /** Shown when there are no tokens yet, e.g. "empty · all qubits |0⟩". */
  empty?: string;
  /** Right-aligned note, e.g. "3 oracle calls". */
  note?: ReactNode;
}

export default function CircuitView({ tokens, empty = "empty", note }: Props) {
  return (
    <div className="glass flex h-10 flex-none items-center gap-1.5 overflow-hidden px-3 text-xs whitespace-nowrap" aria-label="Circuit">
      <span className="mr-1 font-display text-[13px] font-semibold text-gold-l">Circuit</span>
      {tokens.length === 0 ? (
        <span className="text-glass-t">{empty}</span>
      ) : (
        tokens.map((t, i) => (
          <span key={i} className={`motion-safe:animate-rise ${t.on ? "tok on" : "tok"}`}>
            {t.label}
          </span>
        ))
      )}
      <span className="flex-1" />
      {note !== undefined && <span className="text-glass-t">{note}</span>}
    </div>
  );
}
