// Shared UI: CircuitDiagram. A circuit drawn on qubit wires: small gates on every wire (H), blocks that
// span all wires (Oracle, Diffuser), and meters. Scrolls sideways and keeps the newest step in view.

import { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface DiagramStep {
  /** "each": one small gate per wire (e.g. H) · "block": one box over all wires · "measure": a meter per wire. */
  kind: "each" | "block" | "measure";
  /** Gate name; unused for "measure". */
  label?: string;
  /** Block colour. */
  tone?: "gold" | "wood";
}

interface Props {
  qubits: number;
  steps: DiagramStep[];
  /** Extra classes for the frame, e.g. to let it grow: the wires then spread to fill it (16–44px apart). */
  className?: string;
  /** Draw a helper wire below the inputs, prepared with X then H; only blocks (the oracle) touch it. */
  ancilla?: boolean;
}

// Geometry (px): label gutter, wire spacing range, column widths.
const LABEL = 26;
const ROW_MIN = 16;
const ROW_MAX = 44;
const SMALL = 28;
const BLOCK = 56;
const TONE = { gold: "fill-gold stroke-gold-d", wood: "fill-wood-l stroke-wood-d" };

export default function CircuitDiagram({ qubits, steps, className = "", ancilla = false }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState({ w: 0, h: 0 });

  // Track the frame size so the wires spread over a tall frame and run its full width.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setFrame({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the newest gate in view.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [steps.length]);

  // A frame without a set height measures as the drawing itself, so the spacing stays put (no resize loop).
  // Rounded down so a sub-pixel overflow can't toggle a scrollbar on and off.
  const total = qubits + (ancilla ? 1 : 0);
  const row = Math.min(ROW_MAX, Math.max(ROW_MIN, Math.floor(frame.h / total)));
  const all = Array.from({ length: total }, (_, q) => row / 2 + q * row);
  const wires = all.slice(0, qubits);
  const height = total * row;
  const xs: number[] = [];
  // The helper's X and H prep sits in front of the player's steps.
  let width = LABEL + (ancilla ? 2 * SMALL : 0);
  for (const s of steps) {
    xs.push(width);
    width += s.kind === "block" ? BLOCK : SMALL;
  }
  width = Math.max(width + 12, Math.floor(frame.w));

  const small = (cx: number, y: number, label?: string) => (
    <>
      <rect x={cx - 9} y={y - 6.5} width="18" height="13" rx="2.5" className="fill-paper stroke-ink" strokeWidth="1.2" />
      {label !== undefined ? (
        <text x={cx} y={y + 3.5} textAnchor="middle" className="fill-ink font-mono text-[9.5px] font-bold">{label}</text>
      ) : (
        <path d={`M${cx - 5} ${y + 3}a5 5 0 0 1 10 0M${cx} ${y + 3}l3.5-6`} className="fill-none stroke-ink" strokeWidth="1.2" />
      )}
    </>
  );

  return (
    <div ref={scroller} className={`grid overflow-x-auto rounded-lg border-2 border-rule bg-paper p-2 ${className}`}>
      <svg width={width} height={height} role="img" aria-label={`Circuit on ${qubits} qubits${ancilla ? " plus a helper" : ""}: ${steps.map((s) => s.label ?? "measure").join(", ")}`} className="m-auto block">
        {all.map((y, q) => (
          <g key={q}>
            <text x="2" y={y + 3.5} className="fill-ink-soft font-mono text-[9.5px]">q{q}</text>
            <line x1={LABEL - 4} x2={width - 4} y1={y} y2={y} className="stroke-ink-soft" strokeWidth="1" />
          </g>
        ))}
        {ancilla && (
          <g>
            {small(LABEL + SMALL / 2, all[qubits], "X")}
            {small(LABEL + SMALL * 1.5, all[qubits], "H")}
          </g>
        )}
        {steps.map((s, i) =>
          s.kind === "block" ? (
            <g key={i} className="motion-safe:animate-fade">
              <rect x={xs[i] + 4} y="3" width={BLOCK - 8} height={height - 6} rx="4" className={TONE[s.tone ?? "wood"]} strokeWidth="1.5" />
              <text x={xs[i] + BLOCK / 2} y={height / 2 + 3.5} textAnchor="middle" className="fill-ink font-display text-[10px] font-semibold">{s.label}</text>
            </g>
          ) : (
            <g key={i} className="motion-safe:animate-fade">
              {wires.map((y, q) => <g key={q}>{small(xs[i] + SMALL / 2, y, s.kind === "each" ? (s.label ?? "") : undefined)}</g>)}
            </g>
          ),
        )}
      </svg>
    </div>
  );
}
