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
  /** Learn mode: hide the treasure in the clicked chest · You vs Quantum: open the clicked chest. */
  onPick?: (chest: number) => void;
  /** You vs Quantum: chests the player already opened (drawn empty). */
  opened?: number[];
  /** You vs Bot vs Quantum: chests the classical bot opened (drawn empty, with a blue ring). */
  botOpened?: number[];
  /** Hint under the board. */
  note?: string;
}

/** Columns for the squarest grid: 2^ceil(n/2) (e.g. 7 qubits → 16 × 8). */
export const gridCols = (n: number) => 2 ** Math.ceil(n / 2);

const NOTE = "absolute inset-x-0 bottom-1.5 m-0 text-center text-[13px] text-glass-t";

export default function Board({ n, probabilities, target, measured, hidden, onPick, opened = [], botOpened = [], note }: Props) {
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
          const byBot = botOpened.includes(i);
          const isOpen = byBot || opened.includes(i);
          const cls = ["chest", isOpen && i !== target && "opened", byBot && "bot", i === target && "target", i === measured && "measured", i === measured && i === target && "z-10 motion-safe:animate-pop"].filter(Boolean).join(" ");
          const label = `Chest ${i} (${bin(i, n)})${hidden ? "" : `: ${pct(p)}`}${i === target ? ", treasure" : isOpen ? ", empty" : ""}${byBot ? " (opened by the bot)" : ""}`;
          const style = { "--rel": rel.toFixed(4), "--p": (hidden ? 0 : p).toFixed(4) } as CSSProperties;
          return onPick ? (
            <button key={i} className={cls} style={style} aria-label={label} title={label} onClick={() => onPick(i)} disabled={isOpen} />
          ) : (
            <span key={i} className={cls} style={style} aria-label={label} title={label}>
              {!hidden && p >= 0.01 && <i className={`absolute bottom-[3px] left-1/2 h-[calc(var(--p)*(100%-6px))] w-[max(2px,14%)] -translate-x-1/2 rounded-xs transition-[height] duration-500 ease-out ${i === target ? "bg-target" : "bg-white"}`} />}
            </span>
          );
        })}
      </div>
      {note && <p className={NOTE}>{note}</p>}
    </div>
  );
}
