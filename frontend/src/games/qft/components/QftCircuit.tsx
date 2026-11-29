// QFT: the player's circuit drawn gate by gate on the qubit wires: each layer's H, its controlled-R gates
// (R box on the layer's qubit, control dot on the lower qubit), the swaps and the meters.
// Same look as the shared CircuitDiagram; scrolls sideways and keeps the newest gate in view.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { QftOp } from "../store";

/** One drawing column. `layer` is 1-based, for the band behind each layer's gates. */
export type Column =
  | { kind: "tune" }
  | { kind: "h"; qubit: number; layer: number }
  | { kind: "r"; k: number; control: number; target: number; layer: number }
  | { kind: "swap"; a: number; b: number }
  | { kind: "measure" };

/**
 * The gates of the player's op list, in order (same as backend qft.py):
 * layer L acts on qubit j = n − L: H(j), then R_k controlled by qubit m = j − 1 … 0, with k = j − m + 1.
 */
export function columns(n: number, ops: QftOp[]): Column[] {
  const cols: Column[] = [{ kind: "tune" }];
  let layer = 0;
  for (const op of ops) {
    if (op === "qft_layer") {
      layer++;
      const j = n - layer;
      cols.push({ kind: "h", qubit: j, layer });
      for (let m = j - 1; m >= 0; m--) cols.push({ kind: "r", k: j - m + 1, control: m, target: j, layer });
    } else if (op === "swap") {
      for (let i = 0; i < Math.floor(n / 2); i++) cols.push({ kind: "swap", a: i, b: n - 1 - i });
    } else {
      cols.push({ kind: "measure" });
    }
  }
  return cols;
}

interface Props {
  n: number;
  ops: QftOp[];
  className?: string;
}

// Geometry (px): label gutter, band label strip, wire spacing range, column widths.
const LABEL = 26;
const TOP = 16;
const ROW_MIN = 16;
const ROW_MAX = 40;
const COL = 26;
const TUNE = 44;

export default function QftCircuit({ n, ops, className = "" }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState({ w: 0, h: 0 });
  const cols = columns(n, ops);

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
  }, [cols.length]);

  const row = Math.min(ROW_MAX, Math.max(ROW_MIN, Math.floor((frame.h - TOP) / n)));
  const y = (q: number) => TOP + row / 2 + q * row;
  const height = TOP + n * row;
  const xs: number[] = [];
  let width = LABEL;
  for (const c of cols) {
    xs.push(width);
    width += c.kind === "tune" ? TUNE : COL;
  }
  width = Math.max(width + 12, Math.floor(frame.w));

  // One band per layer, behind its H and R columns.
  const bands: { layer: number; x: number; w: number }[] = [];
  cols.forEach((c, i) => {
    if (c.kind !== "h" && c.kind !== "r") return;
    const last = bands.at(-1);
    if (last && last.layer === c.layer) last.w += COL;
    else bands.push({ layer: c.layer, x: xs[i], w: COL });
  });

  const box = (cx: number, cy: number, label: string, fill: string) => (
    <>
      <rect x={cx - 10} y={cy - 7} width="20" height="14" rx="2.5" className={`${fill} stroke-ink`} strokeWidth="1.2" />
      <text x={cx} y={cy + 3.5} textAnchor="middle" className="fill-ink font-mono text-[9px] font-bold">{label}</text>
    </>
  );

  return (
    <div ref={scroller} className={`grid overflow-x-auto rounded-lg border-2 border-rule bg-paper p-2 ${className}`}>
      <svg width={width} height={height} role="img" aria-label={`QFT circuit on ${n} qubits: ${ops.length ? ops.join(", ") : "tune only"}`} className="m-auto block">
        {bands.map((b) => (
          <g key={b.layer}>
            <rect x={b.x + 1} y="0" width={b.w - 2} height={height} rx="4" className={b.layer % 2 ? "fill-gold/15" : "fill-sea/10"} />
            <text x={b.x + b.w / 2} y="11" textAnchor="middle" className="fill-ink-soft font-display text-[10px] font-semibold">L{b.layer}</text>
          </g>
        ))}
        {Array.from({ length: n }, (_, q) => (
          <g key={q}>
            <text x="2" y={y(q) + 3.5} className="fill-ink-soft font-mono text-[9.5px]">q{q}</text>
            <line x1={LABEL - 4} x2={width - 4} y1={y(q)} y2={y(q)} className="stroke-ink-soft" strokeWidth="1" />
          </g>
        ))}
        {cols.map((c, i) => {
          const cx = xs[i] + COL / 2;
          if (c.kind === "tune")
            return (
              <g key={i}>
                <rect x={xs[i] + 4} y={TOP + 2} width={TUNE - 8} height={n * row - 4} rx="4" className="fill-wood-l stroke-wood-d" strokeWidth="1.5" />
                <text x={xs[i] + TUNE / 2} y={TOP + (n * row) / 2 + 3.5} textAnchor="middle" className="fill-ink font-display text-[10px] font-semibold">Tune</text>
              </g>
            );
          if (c.kind === "h") return <g key={i} className="motion-safe:animate-fade">{box(cx, y(c.qubit), "H", "fill-gold")}</g>;
          if (c.kind === "r")
            return (
              <g key={i} className="motion-safe:animate-fade">
                <title>{`R${c.k} (${(360 / 2 ** c.k).toFixed(2).replace(/\.?0+$/, "")}°): control q${c.control} → q${c.target}`}</title>
                <line x1={cx} x2={cx} y1={y(c.control)} y2={y(c.target)} className="stroke-ink" strokeWidth="1.2" />
                <circle cx={cx} cy={y(c.control)} r="3" className="fill-ink" />
                {box(cx, y(c.target), `R${c.k}`, "fill-paper")}
              </g>
            );
          if (c.kind === "swap")
            return (
              <g key={i} className="motion-safe:animate-fade stroke-ink" strokeWidth="1.4">
                <line x1={cx} x2={cx} y1={y(c.a)} y2={y(c.b)} />
                {[c.a, c.b].map((q) => (
                  <path key={q} d={`M${cx - 4} ${y(q) - 4}l8 8m0-8l-8 8`} />
                ))}
              </g>
            );
          return (
            <g key={i} className="motion-safe:animate-fade">
              {Array.from({ length: n }, (_, q) => (
                <g key={q}>
                  <rect x={cx - 9} y={y(q) - 6.5} width="18" height="13" rx="2.5" className="fill-paper stroke-ink" strokeWidth="1.2" />
                  <path d={`M${cx - 5} ${y(q) + 3}a5 5 0 0 1 10 0M${cx} ${y(q) + 3}l3.5-6`} className="fill-none stroke-ink" strokeWidth="1.2" />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
