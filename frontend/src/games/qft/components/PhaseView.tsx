// QFT: the rotation angles of the newest layer on a dial (same look as Treasure Hunt's ArrowView).
// R_k turns the phase by 360°/2^k: R2 = 90°, R3 = 45°, R4 = 22.5° … The needle points at the finest
// rotation this layer uses. Only gate angles are drawn here; the quantum results come from the backend.

/** Angle of R_k in degrees: 360° / 2^k. */
export const rDeg = (k: number) => 360 / 2 ** k;

/** "2.8125" → "2.81°", "90" → "90°". */
export const fmtDeg = (d: number) => `${Number(d.toFixed(2))}°`;

interface Props {
  n: number;
  /** Layers applied so far (0 … n). */
  layers: number;
}

const CX = 86;
const CY = 90;
const R = 62;
const rad = (d: number) => (d * Math.PI) / 180;
const at = (d: number, radius: number) => [CX + radius * Math.cos(rad(d)), CY - radius * Math.sin(rad(d))];

/** The R gates of layer `layer` (1-based) on n qubits: k = 2 … n − layer + 1. Empty for the last layer (H only). */
export function layerRotations(n: number, layer: number): number[] {
  if (layer < 1) return [];
  return Array.from({ length: n - layer }, (_, i) => i + 2);
}

export default function PhaseView({ n, layers }: Props) {
  const used = layerRotations(n, layers);
  const finest = used.length ? rDeg(used.at(-1)!) : null;
  const all = Array.from({ length: n - 1 }, (_, i) => i + 2); // R2 … Rn

  return (
    <svg className="w-full max-w-[320px] flex-none self-center text-ink lg:max-w-none [&_.needle]:transition-transform [&_.needle]:duration-500 [&_.needle]:ease-bounce [&_text]:font-sans" viewBox="0 0 172 110" role="img" aria-label={finest === null ? "No rotations yet" : `Layer ${layers} rotates by ${used.map((k) => fmtDeg(rDeg(k))).join(", ")}`}>
      <path d={`M${CX - R - 6} ${CY}A${R + 6} ${R + 6} 0 0 1 ${CX + R + 6} ${CY}`} fill="none" stroke="currentColor" strokeOpacity={0.18} />
      <line x1={CX} y1={CY} x2={CX} y2={CY - R - 8} stroke="var(--acc-d)" strokeDasharray="2 3" />
      <line x1={CX} y1={CY} x2={CX + R + 8} y2={CY} stroke="currentColor" strokeOpacity={0.3} />
      {all.map((k) => {
        const on = used.includes(k);
        const [x1, y1] = at(rDeg(k), R - 5);
        const [x2, y2] = at(rDeg(k), R + 3);
        return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? "var(--acc-d)" : "currentColor"} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 2.5 : 1} />;
      })}
      {finest !== null && (
        <line
          className="needle"
          x1={CX}
          y1={CY}
          x2={CX + R}
          y2={CY}
          style={{ transform: `rotate(${-rad(finest)}rad)`, transformOrigin: `${CX}px ${CY}px` }}
          stroke="#1b8fc7"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      <circle cx={CX} cy={CY} r="3.5" fill="currentColor" />
      <text x={CX} y={CY - R - 12} fill="var(--acc-d)" fontSize="10" fontWeight="700" textAnchor="middle">R2 · 90°</text>
      <text x={CX + R + 6} y={CY + 13} fill="var(--color-ink-soft)" fontSize="10" textAnchor="end">0°</text>
      <text x={CX - R - 6} y={CY + 13} fill="currentColor" fontSize="10" fontFamily="var(--font-mono)">
        {layers === 0 ? "no layer yet" : finest === null ? "H only" : fmtDeg(finest)}
      </text>
    </svg>
  );
}
