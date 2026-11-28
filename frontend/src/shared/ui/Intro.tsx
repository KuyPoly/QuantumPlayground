// Shared UI: Intro. "How to play" dialog shown before a game: the steps, the goal, then Learn or Start match.

import { useEffect, useRef, type ReactNode } from "react";
import "./ui.css";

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
    <div className="ov">
      <div className="mbox" role="dialog" aria-modal="true" aria-labelledby="qp-intro-title">
        <h2 id="qp-intro-title">{title}</h2>
        <p className="sub">{sub}</p>
        <ol className="how">
          {steps.map((s) => (
            <li key={s.key}>
              <div className="top">
                <span className="kbd">{s.key}</span>
                <b>{s.name}</b>
              </div>
              <span className="gate">{s.gate}</span>
              <h5>What it does</h5>
              <p>{s.does}</p>
              <h5>What you learn</h5>
              <p className="learn">{s.learn}</p>
            </li>
          ))}
        </ol>
        <div className="goal">
          <span>Goal</span>
          <div>{goal}</div>
          {rule !== undefined && (
            <>
              <span>Turns</span>
              <div>{rule}</div>
            </>
          )}
        </div>
        <div className="mfoot">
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
