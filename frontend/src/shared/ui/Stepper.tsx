// Shared UI: Stepper. Numbered progress track (done ✓ / now / next) for the game header.

import "./ui.css";

interface Props {
  steps: string[];
  /** Index of the current step; steps before it are done. */
  current: number;
}

const CHECK = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5 9-10" />
  </svg>
);

export default function Stepper({ steps, current }: Props) {
  return (
    <ol className="track" aria-label="Progress">
      {steps.map((label, i) => {
        const state = i < current ? "done" : i === current ? "now" : "";
        return (
          <li key={label} className={`tk ${state}`} aria-current={i === current ? "step" : undefined}>
            {i > 0 && <hr aria-hidden="true" />}
            <i>{i < current ? CHECK : i + 1}</i>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
