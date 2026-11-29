// QFT: progress through the circuit: one box per layer, then the swap.

interface Props {
  n: number;
  layers: number;
  swaps: number;
  /** Gates in each layer, from the backend's meta (unknown before the first answer). */
  gatesPerLayer: number[] | null;
}

const DONE = "bg-gold text-ink ring-2 ring-gold-d ring-inset motion-safe:animate-pop";
const TODO = "bg-paper text-ink-soft ring-2 ring-rule ring-inset";

export default function Layers({ n, layers, swaps, gatesPerLayer }: Props) {
  return (
    <div className="flex flex-none flex-wrap items-center gap-1.5" aria-label={`${layers} of ${n} layers, ${swaps ? "swapped" : "not swapped"}`}>
      <span className="mr-1 font-display text-[13px] font-semibold text-ink">Layers</span>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          title={gatesPerLayer ? `Layer ${i + 1}: ${gatesPerLayer[i]} gate${gatesPerLayer[i] === 1 ? "" : "s"}` : `Layer ${i + 1}`}
          className={`grid h-7 min-w-7 place-items-center rounded-md px-1 font-mono text-xs font-semibold transition ${i < layers ? DONE : TODO}`}
        >
          L{i + 1}
        </span>
      ))}
      <span className="mx-0.5 text-ink-soft">→</span>
      <span className={`grid h-7 place-items-center rounded-md px-2 font-mono text-xs font-semibold transition ${swaps ? DONE : TODO}`}>Swap{swaps > 1 ? ` × ${swaps}` : ""}</span>
      <span className="ml-auto text-xs text-ink-soft tabular-nums">
        {layers} / {n}
      </span>
    </div>
  );
}
