// Shared UI: Lamp. Small status light on the LCD: off, on (running), ok (correct) or bad (wrong).

export type LampState = "off" | "on" | "ok" | "bad";

const LOOK: Record<LampState, string> = {
  off: "bg-white/30 ring-2 ring-white/50 ring-inset",
  on: "bg-lcd-on motion-safe:animate-pulse",
  ok: "bg-lcd-on motion-safe:animate-pop",
  bad: "bg-neg motion-safe:animate-pop",
};

export default function Lamp({ state, label }: { state: LampState; label: string }) {
  return <span className={`inline-block size-3.5 flex-none rounded-full transition ${LOOK[state]}`} role="img" aria-label={label} />;
}
