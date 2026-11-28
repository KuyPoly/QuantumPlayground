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

const NOTE = "absolute inset-x-0 bottom-1.5 m-0 text-center text-[13px] text-glass-t";

export default function Board({ n, probabilities, target, measured, hidden, onPick }: Props) {
  const size = 2 ** n;

  return (
    <div className="relative grid h-[clamp(200px,62vw,45vh)] sm:h-[60vh] flex-none place-items-center bg-glass-2 px-3 pt-3 pb-[30px] [container-type:size] lg:h-auto lg:min-h-0 lg:flex-1">
      <div
        className={`board grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-1${onPick ? " [&>.chest]:cursor-pointer [&>.chest:hover]:outline-2 [&>.chest:hover]:-outline-offset-2 [&>.chest:hover]:outline-white" : ""}`}
        style={{ "--cols": gridCols(n), "--rows": size / gridCols(n) } as CSSProperties}
        role="group"
        aria-label={`${size} chests`}
      >
        {Array.from({ length: size }, (_, i) => {
          const p = probabilities[i] ?? 0;
          const rel = hidden ? 0 : Math.sqrt(p); // absolute √p scale: small chances stay visible, overshoot dims the target
          const cls = ["chest", i === target && "target", i === measured && "measured", i === measured && i === target && "z-10 motion-safe:animate-pop"].filter(Boolean).join(" ");
          const label = `Chest ${i} (${bin(i, n)})${hidden ? "" : `: ${pct(p)}`}${i === target ? ", treasure" : ""}`;
          const style = { "--rel": rel.toFixed(4), "--p": (hidden ? 0 : p).toFixed(4) } as CSSProperties;
          return onPick ? (
            <button key={i} className={cls} style={style} aria-label={label} title={label} onClick={() => onPick(i)} />
          ) : (
            <span key={i} className={cls} style={style} aria-label={label} title={label}>
              {!hidden && p >= 0.01 && <i className={`absolute bottom-[3px] left-1/2 h-[calc(var(--p)*(100%-6px))] w-[max(2px,14%)] -translate-x-1/2 rounded-xs transition-[height] duration-500 ease-out ${i === target ? "bg-target" : "bg-white"}`} />}
            </span>
          );
        })}
      </div>
      {hidden && measured === null && (
        <p className={NOTE}>Probabilities hidden, like on real hardware. Count your rounds.</p>
      )}
      {onPick && <p className={NOTE}>Click a chest to hide the treasure there.</p>}
    </div>
  );
}
