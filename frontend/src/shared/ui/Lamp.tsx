// Shared UI: Lamp. Small status light: off, on (accent), ok (correct) or bad (wrong).

import "./ui.css";

export type LampState = "off" | "on" | "ok" | "bad";

export default function Lamp({ state, label }: { state: LampState; label: string }) {
  return <span className={`lamp ${state}`} role="img" aria-label={label} />;
}
