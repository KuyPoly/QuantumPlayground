// Grover: treasure board of 2^n chests. Brightness (√p) and bar height (p) show each chest's probability
// (from the backend). In a match the probabilities are hidden, like on real hardware.

import type { CSSProperties } from "react";
import { bin, pct } from "../../../shared/ui/format";

interface Props {
  n: number;
  probabilities: number[];
  /** Shown only in learn mode, or after measuring. */
  target: number | null;
  measured: number | null;
  hidden: boolean;
  /** Learn mode before the first op: click a chest to hide the treasure there. */
  onPick?: (chest: number) => void;
}

/** Columns for the squarest grid: 2^ceil(n/2) (e.g. 7 qubits → 16 × 8). */
export const gridCols = (n: number) => 2 ** Math.ceil(n / 2);

export default function Board({ n, probabilities, target, measured, hidden, onPick }: Props) {
  const size = 2 ** n;

  return (
    <div className="board-wrap">
      <div
        className={`board${onPick ? " picking" : ""}`}
        style={{ "--cols": gridCols(n), "--rows": size / gridCols(n) } as CSSProperties}
        role="group"
        aria-label={`${size} chests`}
      >
        {Array.from({ length: size }, (_, i) => {
          const p = probabilities[i] ?? 0;
          const rel = hidden ? 0 : Math.sqrt(p); // absolute √p scale: small chances stay visible, overshoot dims the target
          const cls = ["chest", i === target && "target", i === measured && "measured"].filter(Boolean).join(" ");
          const label = `Chest ${i} (${bin(i, n)})${hidden ? "" : `: ${pct(p)}`}${i === target ? ", treasure" : ""}`;
          const style = { "--rel": rel.toFixed(4), "--p": (hidden ? 0 : p).toFixed(4) } as CSSProperties;
          return onPick ? (
            <button key={i} className={cls} style={style} aria-label={label} title={label} onClick={() => onPick(i)} />
          ) : (
            <span key={i} className={cls} style={style} aria-label={label} title={label}>
              {!hidden && p >= 0.01 && <i className="pbar" />}
            </span>
          );
        })}
      </div>
      {hidden && measured === null && (
        <p className="board-note">Probabilities hidden, like on real hardware. Count your rounds.</p>
      )}
      {onPick && <p className="board-note pick">Click a chest to hide the treasure there.</p>}
    </div>
  );
}
