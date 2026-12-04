// Treasure Hunt and Secret Code: every outcome (chest or code) as a horizontal bar on a 0–100 % scale, most likely first, in a scrolling list. Values
// come from the backend: probabilities while playing, shot counts (as a share of all shots) after measuring.

import { pct } from "./format";

interface Props {
  /** values[outcome] = share between 0 and 1. */
  values: number[];
  /** The treasure or secret; null while it is hidden: no bar is marked. */
  target: number | null;
  title: string;
  /** What the outcomes are, e.g. "chests". */
  noun: string;
  label: (index: number) => string;
}

function Row({ label, value, fill, bold }: { label: string; value: number; fill: string; bold?: boolean }) {
  return (
    <li className={`grid flex-none grid-cols-[84px_minmax(0,1fr)_48px] items-center gap-2 ${bold ? "font-bold text-ink" : "text-ink-soft"}`}>
      <span>{label}</span>
      <span className="h-3.5 overflow-hidden rounded bg-chip">
        <i className="block h-full" style={{ width: `${value * 100}%`, minWidth: value > 0 ? 2 : 0, background: fill }} />
      </span>
      <span className="text-right tabular-nums">{pct(value)}</span>
    </li>
  );
}

export default function Histogram({ values, target, title, noun, label }: Props) {
  // Highest first; equal chances stay in index order.
  const sorted = values.map((_, i) => i).sort((a, b) => values[b] - values[a]);

  return (
    <figure className="m-0 flex min-h-0 flex-col gap-2 text-[12px]">
      <figcaption className="text-ink-soft">
        {title} · {values.length} {noun}, highest first
      </figcaption>
      <ul className="m-0 flex max-h-80 min-h-0 list-none flex-col gap-1.5 overflow-y-auto p-0 pr-1 lg:max-h-none" tabIndex={0} aria-label={title}>
        {sorted.map((i) => (
          <Row key={i} label={label(i)} value={values[i]} fill={i === target ? "var(--acc-d)" : "#1b8fc7"} bold={i === target} />
        ))}
      </ul>
    </figure>
  );
}
