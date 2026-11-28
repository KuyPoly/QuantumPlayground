// Placeholder shown after Start until a game's play screen is built.

import type { GameSettings } from "../types";
import { MATCH_TYPES, NOISE_PROFILES } from "../types";
import Parrot from "./Parrot";

interface Props {
  settings: GameSettings;
  onBack: () => void;
}

export default function ComingSoon({ settings, onBack }: Props) {
  const match = MATCH_TYPES.find((m) => m.value === settings.match)?.label;
  const noise = NOISE_PROFILES.find((n) => n.value === settings.noise.profile)?.label;

  return (
    <section className="card mx-auto w-full max-w-xl items-center gap-3 py-8 text-center motion-safe:animate-rise">
      <Parrot className="w-24 motion-safe:animate-bob" />
      <h2 className="m-0 text-2xl font-bold">Game screen coming soon</h2>
      <p className="m-0 text-ink-soft">
        {match} · {settings.qubits} qubits · {noise}
      </p>
      <button className="btn pri mt-2" onClick={onBack}>
        Back to setup
      </button>
    </section>
  );
}
