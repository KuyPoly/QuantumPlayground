// Circuit model shared by all games: turns the user's op list into tokens for CircuitView.
// Drawing only: no simulation happens here.

export interface CircuitToken {
  label: string;
  on?: boolean;
}

/**
 * Folds long runs of a repeated block of 1 or 2 labels:
 * ["Oracle","Diffuser"] × 5 → "(Oracle · Diffuser) × 5", ["H"] × 6 → "H × 6".
 */
export function collapse(labels: string[], minRepeat = 4): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < labels.length) {
    let folded = false;
    for (const size of [1, 2]) {
      const block = labels.slice(i, i + size);
      if (block.length < size || (size === 2 && block[0] === block[1])) continue;
      let reps = 1;
      while (block.every((l, j) => labels[i + reps * size + j] === l)) reps++;
      if (reps >= minRepeat) {
        out.push(size === 1 ? `${block[0]} × ${reps}` : `(${block.join(" · ")}) × ${reps}`);
        i += reps * size;
        folded = true;
        break;
      }
    }
    if (!folded) out.push(labels[i++]);
  }
  return out;
}

/** Maps op ids to display labels, collapses repeats, and highlights `activeOp` (e.g. "measure"). */
export function toTokens(ops: string[], labels: Record<string, string>, activeOp?: string): CircuitToken[] {
  const active = activeOp === undefined ? undefined : (labels[activeOp] ?? activeOp);
  return collapse(ops.map((op) => labels[op] ?? op)).map((label) =>
    label === active ? { label, on: true } : { label },
  );
}
