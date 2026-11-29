// QFT: progress through the circuit: one box per layer, then the swap.

interface Props {
  n: number;
  layers: number;
  swaps: number;
  /** Gates in each layer, from the backend's meta (unknown before the first answer). */
  gatesPerLayer: number[] | null;
}

export default function Layers({ n, layers, swaps, gatesPerLayer }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`${layers} of ${n} layers, ${swaps ? "swapped" : "not swapped"}`}>
      <span className="mr-1 font-display text-[13px] font-semibold text-gold-l">Layers</span>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          title={gatesPerLayer ? `Layer ${i + 1}: ${gatesPerLayer[i]} gate${gatesPerLayer[i] === 1 ? "" : "s"}` : `Layer ${i + 1}`}
          className={`grid h-7 min-w-7 place-items-center rounded-md px-1 font-mono text-xs transition ${i < layers ? "bg-gold text-ink motion-safe:animate-pop" : "bg-glass-2 text-glass-t ring-1 ring-glass-line ring-inset"}`}
        >
          L{i + 1}
        </span>
      ))}
      <span className="mx-0.5 text-glass-t">→</span>
      <span className={`grid h-7 place-items-center rounded-md px-2 font-mono text-xs transition ${swaps ? "bg-gold text-ink motion-safe:animate-pop" : "bg-glass-2 text-glass-t ring-1 ring-glass-line ring-inset"}`}>
        Swap{swaps > 1 ? ` × ${swaps}` : ""}
      </span>
      <span className="ml-auto text-xs text-glass-t tabular-nums">
        {layers} / {n}
      </span>
    </div>
  );
}
