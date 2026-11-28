// Placeholder shown after Start until a game's play screen is built.

import type { GameSettings } from "../types";
import { MATCH_TYPES, NOISE_PROFILES } from "../types";

interface Props {
  settings: GameSettings;
  onBack: () => void;
}

export default function ComingSoon({ settings, onBack }: Props) {
  const match = MATCH_TYPES.find((m) => m.value === settings.match)?.label;
  const noise = NOISE_PROFILES.find((n) => n.value === settings.noise.profile)?.label;

  return (
    <section className="card">
      <h2>Game screen coming soon</h2>
      <p className="muted">
        {match} · {settings.qubits} qubits · {noise}
      </p>
      <button className="btn" onClick={onBack}>
        Back to setup
      </button>
    </section>
  );
}
