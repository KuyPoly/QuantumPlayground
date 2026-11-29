// BV: the most likely codes right now, from the backend's probabilities.
// 2^10 bars would be unreadable, so only the top few are drawn.

import { bin, pct } from "../../../shared/ui/format";

interface Props {
  n: number;
  probabilities: number[];
  /** Highlighted row; null when the secret is hidden. */
  secret: string | null;
  /** A match before measuring: chances stay hidden, like on real hardware. */
  hidden: boolean;
}

const TOP = 8;
const NOTE = "m-0 text-center text-[13px] text-ink-soft";

export function topCodes(probabilities: number[], count = TOP): { index: number; p: number }[] {
  return probabilities
    .map((p, index) => ({ index, p }))
    .filter((c) => c.p >= 0.0005)
    .sort((a, b) => b.p - a.p || a.index - b.index)
    .slice(0, count);
}

function Row({ code, p, mine }: { code: string; p: number; mine: boolean }) {
  return (
    <li className={`grid grid-cols-[auto_minmax(0,1fr)_60px] items-center gap-3 rounded-lg px-2.5 py-1 ${mine ? "bg-gold-l ring-2 ring-gold-d ring-inset" : "bg-paper/60"}`}>
      <code className={`font-mono text-sm font-semibold tracking-wider ${mine ? "text-ink" : "text-ink-soft"}`}>{code}</code>
      <span className="h-2.5 overflow-hidden rounded-full bg-rule">
        <i className={`block h-full rounded-full transition-[width] duration-500 ease-out ${mine ? "bg-gold-d" : "bg-pos"}`} style={{ width: `${p * 100}%` }} />
      </span>
      <b className="text-right font-mono text-[13px] tabular-nums">{pct(p)}</b>
    </li>
  );
}

export default function ProbChart({ n, probabilities, secret, hidden }: Props) {
  if (hidden) return <p className={NOTE}>Chances hidden, like on real hardware. Trust your circuit.</p>;
  if (probabilities.length === 0) return <p className={NOTE}>All qubits start at |0⟩. Add a gate to see where the chances go.</p>;

  // Right after H all or the oracle every code is equally likely; listing 8 of them would suggest a ranking.
  const max = Math.max(...probabilities);
  if (probabilities.every((p) => Math.abs(p - max) < 1e-9)) {
    return (
      <div className="w-full max-w-xl self-center">
        <ul className="m-0 list-none p-0" aria-label="Chances">
          <Row code="every code" p={max} mine={false} />
        </ul>
        <p className={`${NOTE} mt-2 text-xs`}>All {probabilities.length} codes are equally likely. Measuring now is a blind guess.</p>
      </div>
    );
  }

  const top = topCodes(probabilities);
  const rest = probabilities.length - top.length;

  return (
    <div className="w-full max-w-xl self-center">
      <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Most likely codes">
        {top.map(({ index, p }) => {
          const code = bin(index, n);
          return <Row key={index} code={code} p={p} mine={code === secret} />;
        })}
      </ul>
      {rest > 0 && <p className={`${NOTE} mt-2 text-xs`}>{top.length === 1 ? `The other ${rest} codes are near 0%.` : `Top ${top.length} of ${probabilities.length} codes.`}</p>}
    </div>
  );
}
