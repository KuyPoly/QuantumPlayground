// Grover: the treasure's chance after each round you played, read from the backend's per-step
// probabilities (it follows sin²((2k+1)θ)). Learn mode only, since it reveals the target.

import { useEffect } from "react";
import { pct } from "../../../shared/ui/format";

interface Props {
  /** chances[k-1] = target probability after round k. */
  chances: number[];
  optimal: number | null;
  onClose: () => void;
}

export default function RoundsPopup({ chances, optimal, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const best = optimal === null ? -1 : optimal;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0e2a36]/60 p-4 motion-safe:animate-fade sm:p-6" onClick={onClose}>
      <div
        className="flex max-h-[calc(100dvh-32px)] w-full max-w-[560px] flex-col gap-4 overflow-auto rounded-[18px] border-4 border-wood-d bg-paper p-5 text-ink shadow-[0_8px_0_rgb(60_35_10/0.4)] motion-safe:animate-rise sm:p-6"
        role="dialog" aria-modal="true" aria-labelledby="rounds-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="rounds-title" className="m-0 text-[26px] leading-tight font-bold">Your rounds so far</h2>
        <p className="-mt-2 mb-0 text-ink-soft">The treasure's chance after each round, from the simulator. The best stop is round {optimal ?? "?"}.</p>
        {chances.length === 0 ? (
          <p className="m-0 text-ink-soft">Play a round (Oracle, then Diffuser) to see it here.</p>
        ) : (
          <div className="flex max-h-[50vh] flex-col gap-0.5 overflow-auto">
            {chances.map((p, i) => {
              const k = i + 1;
              const isBest = k === best;
              const over = k > best && best >= 0;
              return (
                <div key={k} className={`grid grid-cols-[72px_minmax(0,1fr)_64px] items-center gap-3 rounded-lg px-2 py-[3px] font-mono text-[12.5px] ${isBest ? "bg-gold-l font-bold text-ink" : "text-ink-soft"}`}>
                  <span>round {k}</span>
                  <span className="h-2 overflow-hidden rounded bg-chip">
                    <i className={`block h-full ${isBest ? "bg-ok" : over ? "bg-neg" : "bg-pos"}`} style={{ width: `${(p * 100).toFixed(1)}%` }} />
                  </span>
                  <span>{pct(p)}</span>
                </div>
              );
            })}
          </div>
        )}
        <div className="flex justify-end">
          <button className="btn pri" onClick={onClose} autoFocus>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
