// Shared UI: Stepper. Tracker pills (done ✓ / now / next) for the game header.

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
    <ol className="mx-auto hidden items-center gap-1.5 lg:flex" aria-label="Progress">
      {steps.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={label} className={`tp whitespace-nowrap transition duration-200 ${done ? "done" : now ? "on" : ""}`} aria-current={now ? "step" : undefined}>
            {done ? CHECK : <span className="tabular-nums">{i + 1}</span>}
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
