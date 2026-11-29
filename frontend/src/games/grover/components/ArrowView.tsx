// Grover: the state as an arrow turning toward the treasure (90°). Each round turns it by 2θ; past 90° it
// turns away again (overshoot). θ comes from the backend's meta; the arrow only draws it.

import { deg } from "../../../shared/ui/format";

interface Props {
  /** θ = asin(1/√N) in radians, from response.meta.theta; null before the first response. */
  theta: number | null;
  rounds: number;
  optimal: number | null;
}

const CX = 86;
const CY = 90;
const R = 62;
const at = (angle: number, radius: number) => [CX + radius * Math.cos(angle), CY - radius * Math.sin(angle)];

export default function ArrowView({ theta, rounds, optimal }: Props) {
  const angle = theta === null ? 0 : (2 * rounds + 1) * theta;
  const ticks = theta === null || optimal === null ? [] : Array.from({ length: optimal + 7 }, (_, j) => j);

  return (
    <svg className="w-full max-w-[320px] flex-none self-center text-ink lg:max-w-none [&_.needle]:transition-transform [&_.needle]:duration-500 [&_.needle]:ease-bounce [&_text]:font-sans" viewBox="0 0 172 110" role="img" aria-label={`State arrow at ${deg(angle)}; the treasure is at 90°`}>
      <path d={`M${CX - R - 6} ${CY}A${R + 6} ${R + 6} 0 0 1 ${CX + R + 6} ${CY}`} fill="none" stroke="currentColor" strokeOpacity={0.18} />
      <line x1={CX} y1={CY} x2={CX} y2={CY - R - 8} stroke="var(--acc-d)" strokeDasharray="2 3" />
      <line x1={CX} y1={CY} x2={CX + R + 8} y2={CY} stroke="currentColor" strokeOpacity={0.3} />
      {theta !== null &&
        ticks.map((j) => {
          const a = (2 * j + 1) * theta;
          if (a > Math.PI) return null;
          const [x1, y1] = at(a, R - 5);
          const [x2, y2] = at(a, R + 3);
          const best = j === optimal;
          return <line key={j} x1={x1} y1={y1} x2={x2} y2={y2} stroke={best ? "var(--acc-d)" : "currentColor"} strokeOpacity={best ? 1 : 0.4} strokeWidth={best ? 2.5 : 1} />;
        })}
      {theta !== null && (
        <line
          className="needle"
          x1={CX}
          y1={CY}
          x2={CX + R}
          y2={CY}
          style={{ transform: `rotate(${-angle}rad)`, transformOrigin: `${CX}px ${CY}px` }}
          stroke="#1b8fc7"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      <circle cx={CX} cy={CY} r="3.5" fill="currentColor" />
      <text x={CX} y={CY - R - 12} fill="var(--acc-d)" fontSize="10" fontWeight="700" textAnchor="middle">treasure</text>
      <text x={CX + R + 6} y={CY + 13} fill="var(--color-ink-soft)" fontSize="10" textAnchor="end">empty</text>
      <text x={CX - R - 6} y={CY + 13} fill="currentColor" fontSize="10" fontFamily="var(--font-mono)">{deg(angle)}</text>
    </svg>
  );
}
