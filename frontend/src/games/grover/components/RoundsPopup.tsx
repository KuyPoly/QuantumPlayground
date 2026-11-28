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
    <div className="ov" onClick={onClose}>
      <div className="mbox rounds" role="dialog" aria-modal="true" aria-labelledby="rounds-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="rounds-title">Your rounds so far</h2>
        <p className="sub">The treasure's chance after each round, from the simulator. The best stop is round {optimal ?? "?"}.</p>
        {chances.length === 0 ? (
          <p className="muted">Play a round (Oracle, then Diffuser) to see it here.</p>
        ) : (
          <div className="itab">
            {chances.map((p, i) => {
              const k = i + 1;
              const cls = k === best ? "best" : k > best && best >= 0 ? "over" : "";
              return (
                <div key={k} className={`ir ${cls}`}>
                  <span>round {k}</span>
                  <span className="b">
                    <i style={{ width: `${(p * 100).toFixed(1)}%` }} />
                  </span>
                  <span>{pct(p)}</span>
                </div>
              );
            })}
          </div>
        )}
        <div className="mfoot">
          <button className="btn pri" onClick={onClose} autoFocus>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
