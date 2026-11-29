// Grover: treasure board of 2^n chests. Brightness (√p) and bar height (p) show each chest's probability
// (from the backend). In a match the probabilities are hidden, like on real hardware.

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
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

// A chest takes this share of its column pitch; the rest is the gap. Row pitch follows the 62:54 drawing.
const CHEST = 0.82;
const ROW = (CHEST * 54) / 62 + (1 - CHEST);

/** Columns and column pitch (px) that fill a w × h box with `size` (a power of 2) chests as large as they fit.
 *  Columns are powers of 2 too, so every row is full. */
export function fitGrid(size: number, w: number, h: number): { cols: number; pitch: number } {
  let best = { cols: 1, pitch: 0 };
  for (let cols = 1; cols <= size; cols *= 2) {
    const pitch = Math.min(w / cols, h / ((size / cols) * ROW));
    if (pitch > best.pitch) best = { cols, pitch };
  }
  return best;
}

const NOTE = "absolute inset-x-0 bottom-1.5 m-0 text-center text-[13px] font-semibold text-ink-soft";

// The cyan tint is data: its opacity is the chest's √p (--rel, inherited through <use>).
const GLOW = { opacity: "calc(var(--rel) * 0.75)" } as CSSProperties;
const BODY = <rect x="3" y="24" width="56" height="27" rx="3" className="fill-[#a8692f] stroke-[#5a3414]" strokeWidth="2" />;
const STRAPS = (
  <>
    <rect x="11" y="24" width="5" height="27" className="fill-[#5a3414]" />
    <rect x="46" y="24" width="5" height="27" className="fill-[#5a3414]" />
  </>
);

/** Chest drawings, defined once and referenced by every chest. viewBox matches the .board 62:54 ratio. */
function ChestSymbols() {
  return (
    <svg className="absolute size-0" aria-hidden="true">
      <symbol id="chest-closed" viewBox="0 0 62 54">
        <path d="M3 24V15Q3 4 31 4T59 15V24Z" className="fill-[#c98a45] stroke-[#5a3414]" strokeWidth="2" />
        {BODY}
        <path d="M11 6.5Q13 5 16 5V24H11ZM46 5Q49 5 51 6.5V24H46Z" className="fill-[#5a3414]" />
        {STRAPS}
        <rect x="3" y="21" width="56" height="5" className="fill-[#5a3414]" />
        <rect x="25.5" y="17" width="11" height="13" rx="2" className="fill-gold stroke-gold-d" strokeWidth="1.5" />
        <path d="M31 21.5a1.6 1.6 0 1 1-.01 0ZM30.3 23h1.4v3h-1.4Z" className="fill-ink" />
        <path d="M3 51V15Q3 4 31 4T59 15V51Z" fill="rgb(var(--glow))" style={GLOW} />
      </symbol>
      <symbol id="chest-open" viewBox="0 0 62 54">
        <path d="M7 2H55L59 17H3Z" className="fill-[#8a5424] stroke-[#5a3414]" strokeWidth="2" />
        <rect x="3" y="15" width="56" height="11" className="fill-[#2b1708]" />
        {BODY}
        {STRAPS}
        <rect x="3" y="24" width="56" height="4" className="fill-[#5a3414]" />
        <rect x="26.5" y="27" width="9" height="9" rx="2" className="fill-gold stroke-gold-d" strokeWidth="1.5" />
        <path d="M3 51V2H59V51Z" fill="rgb(var(--glow))" style={GLOW} />
      </symbol>
      <symbol id="chest-gold" viewBox="0 0 62 54">
        <use href="#chest-open" />
        <g className="fill-gold stroke-gold-d" strokeWidth="1.2">
          <circle cx="20" cy="21" r="5" />
          <circle cx="31" cy="18" r="5.5" />
          <circle cx="42" cy="21" r="5" />
          <circle cx="26" cy="23" r="4.5" />
          <circle cx="36" cy="23" r="4.5" />
        </g>
      </symbol>
    </svg>
  );
}

export default function Board({ n, probabilities, target, measured, hidden, onPick, opened = [], botOpened = [], note }: Props) {
  const size = 2 ** n;
  const deck = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });

  // Refit the grid whenever the deck changes size (container-type: size keeps the grid from resizing the deck).
  useLayoutEffect(() => {
    const el = deck.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setArea({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { cols, pitch } = fitGrid(size, area.w, area.h);

  return (
    <div ref={deck} className="deck relative grid h-[clamp(200px,62vw,45vh)] sm:h-[60vh] flex-none place-items-center px-4 pt-4 pb-[34px] [container-type:size] lg:h-auto lg:min-h-0 lg:flex-1">
      <ChestSymbols />
      <div
        className={`grid size-full content-evenly justify-evenly ${pitch ? "" : "invisible"} ${onPick ? "[&>.chest:not(:disabled)]:cursor-pointer [&>.chest:hover:not(:disabled)]:-translate-y-0.5" : ""}`}
        style={{ gridTemplateColumns: `repeat(${cols}, ${pitch * CHEST}px)`, gap: `${pitch * (1 - CHEST)}px` }}
        role="group"
        aria-label={`${size} chests`}
      >
        {Array.from({ length: size }, (_, i) => {
          const p = probabilities[i] ?? 0;
          const byBot = botOpened.includes(i);
          const isOpen = byBot || opened.includes(i);
          const showsGold = i === target && (isOpen || i === measured);
          // absolute √p scale: small chances stay visible, overshoot dims the target. A found treasure drops the tint so the gold shows.
          const rel = hidden || showsGold ? 0 : Math.sqrt(p);
          const cls = ["chest", isOpen && i !== target && "opened", byBot && "bot", i === target && "target", i === measured && "measured", i === measured && i === target && "z-10 motion-safe:animate-pop"].filter(Boolean).join(" ");
          const label = `Chest ${i} (${bin(i, n)})${hidden ? "" : `: ${pct(p)}`}${i === target ? ", treasure" : isOpen ? ", empty" : ""}${byBot ? " (opened by the bot)" : ""}`;
          const style = { "--rel": rel.toFixed(4), "--p": (hidden ? 0 : p).toFixed(4) } as CSSProperties;
          const art = (
            <svg viewBox="0 0 62 54" aria-hidden="true">
              <use href={showsGold ? "#chest-gold" : isOpen ? "#chest-open" : "#chest-closed"} />
            </svg>
          );
          return onPick ? (
            <button key={i} className={cls} style={style} aria-label={label} title={label} onClick={() => onPick(i)} disabled={isOpen}>
              {art}
            </button>
          ) : (
            <span key={i} className={cls} style={style} aria-label={label} title={label}>
              {art}
              {!hidden && !showsGold && p >= 0.01 && <i className={`absolute bottom-[3px] left-1/2 h-[calc(var(--p)*(100%-6px))] w-[max(2px,14%)] -translate-x-1/2 rounded-xs transition-[height] duration-500 ease-out ${i === target ? "bg-target" : "bg-white"}`} />}
            </span>
          );
        })}
      </div>
      {note && <p className={NOTE}>{note}</p>}
    </div>
  );
}
