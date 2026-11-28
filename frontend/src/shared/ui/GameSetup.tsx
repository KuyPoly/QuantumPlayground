// Settings board shown before each game: match type, qubits and noise in one consistent place.

import { useState } from "react";
import { DEFAULT_SETTINGS, isNoiseValid, type GameSettings } from "../types";
import MatchSelect from "./MatchSelect";
import NoiseSelect from "./NoiseSelect";
import Parrot from "./Parrot";
import QubitPicker from "./QubitPicker";

interface Props {
  title: string;
  intro: string;
  onStart: (settings: GameSettings) => void;
}

export default function GameSetup({ title, intro, onStart }: Props) {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);

  return (
    <>
      <h1 className="sign mb-3 sm:mb-6">{title}</h1>
      <div className="mx-auto grid w-full max-w-5xl items-start gap-3 sm:gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] md:gap-6">
        <div className="flex flex-col">
          <div className="bubble max-md:flex-row max-md:items-center max-md:after:hidden">
            <Parrot className="w-9 md:hidden" />
            <div className="flex flex-col gap-2">
              <p className="m-0 hidden font-display text-lg leading-tight font-bold sm:block">Set up your game</p>
              <p className="m-0 text-[14px] leading-snug text-ink-soft sm:text-[15px] sm:leading-normal">{intro}</p>
            </div>
          </div>
          <Parrot className="mt-5 ml-2 hidden w-32 motion-safe:animate-bob md:block" />
        </div>
        <section className="card gap-3 p-3.5 sm:gap-4 sm:p-5 motion-safe:animate-rise" aria-label="Game setup">
          <MatchSelect value={settings.match} onChange={(match) => setSettings({ ...settings, match })} />
          <QubitPicker value={settings.qubits} onChange={(qubits) => setSettings({ ...settings, qubits })} />
          <NoiseSelect value={settings.noise} onChange={(noise) => setSettings({ ...settings, noise })} />
          <button className="btn pri big w-full" disabled={!isNoiseValid(settings.noise)} onClick={() => onStart(settings)}>
            Start
          </button>
        </section>
      </div>
    </>
  );
}
