// Settings panel shown before each game: match type, qubits and noise in one consistent place.

import { useState } from "react";
import { DEFAULT_SETTINGS, isNoiseValid, type GameSettings } from "../types";
import MatchSelect from "./MatchSelect";
import NoiseSelect from "./NoiseSelect";
import QubitPicker from "./QubitPicker";

interface Props {
  title: string;
  intro: string;
  onStart: (settings: GameSettings) => void;
}

export default function GameSetup({ title, intro, onStart }: Props) {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);

  return (
    <section className="card setup">
      <h1>{title}</h1>
      <p>{intro}</p>
      <MatchSelect value={settings.match} onChange={(match) => setSettings({ ...settings, match })} />
      <QubitPicker value={settings.qubits} onChange={(qubits) => setSettings({ ...settings, qubits })} />
      <NoiseSelect value={settings.noise} onChange={(noise) => setSettings({ ...settings, noise })} />
      <button className="btn btn--primary" disabled={!isNoiseValid(settings.noise)} onClick={() => onStart(settings)}>
        Start
      </button>
    </section>
  );
}
