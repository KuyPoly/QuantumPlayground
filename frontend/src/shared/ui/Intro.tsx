// Shared UI: Intro. "How to play" dialog shown before a game: the steps, the goal, then Learn or Start match.

import { useEffect, useRef, type ReactNode } from "react";

export interface IntroStep {
  /** Keyboard shortcut shown on the card, e.g. "1". */
  key: string;
  name: string;
  /** Gate or circuit piece, e.g. "Z on the target". */
  gate: string;
  does: ReactNode;
  learn: ReactNode;
}

interface Props {
  title: string;
  sub: ReactNode;
  steps: IntroStep[];
  goal: ReactNode;
  /** Turn rule, e.g. "Each step counts as one turn." */
  rule?: ReactNode;
  onStart: () => void;
  onLearn: () => void;
  /** Escape key; omit to make the dialog stay until a button is chosen. */
  onClose?: () => void;
}

export default function Intro({ title, sub, steps, goal, rule, onStart, onLearn, onClose }: Props) {
  const startRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startRef.current?.focus();
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0e2a36]/60 p-4 motion-safe:animate-fade sm:p-6">
      <div
        className="flex max-h-[calc(100dvh-32px)] w-full max-w-[980px] flex-col gap-4 overflow-auto rounded-[18px] border-4 border-wood-d bg-paper p-5 text-ink shadow-[0_8px_0_rgb(60_35_10/0.4)] motion-safe:animate-rise sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qp-intro-title"
      >
        <h2 id="qp-intro-title" className="m-0 text-[26px] leading-tight font-bold">
          {title}
        </h2>
        <p className="-mt-2 mb-0 text-ink-soft">{sub}</p>
        <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li
              key={s.key}
              className="flex flex-col gap-1.5 rounded-xl border-2 border-opt-line bg-opt p-3.5 motion-safe:animate-rise"
              style={{ animationDelay: `${i * 60}ms`, animationFillMode: "backwards" }}
            >
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 flex-none place-items-center rounded-full bg-ink font-display text-base font-bold text-gold-l" title={`Key ${s.key}`}>{s.key}</span>
                <span className="min-w-0 leading-tight">
                  <b className="block font-display text-[17px] font-bold">{s.name}</b>
                  <span className="block text-xs text-ink-soft">{s.gate}</span>
                </span>
              </div>
              <p className="m-0 mt-1 text-[14px]">{s.does}</p>
              <p className="m-0 mt-auto rounded-lg bg-chip px-2.5 py-1.5 text-[13px] text-ink"><b className="font-display font-semibold">You learn:</b> {s.learn}</p>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-xl border-2 border-gold-d bg-gold-l px-4 py-2.5">
          <span className="font-display text-[14px] font-bold">Goal</span>
          <div>{goal}</div>
          {rule !== undefined && (
            <>
              <span className="font-display text-[14px] font-bold">Turns</span>
              <div>{rule}</div>
            </>
          )}
        </div>
        <div className="flex items-center justify-end gap-3">
          <button className="btn ghost big" onClick={onLearn}>
            Learn
          </button>
          <button ref={startRef} className="btn pri big" onClick={onStart}>
            Start match
          </button>
        </div>
      </div>
    </div>
  );
}
