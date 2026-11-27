// Melody Detective: setup screen, then the game. The game screen is not built yet.

import { useState } from "react";
import ComingSoon from "../../shared/ui/ComingSoon";
import GameSetup from "../../shared/ui/GameSetup";
import type { GameSettings } from "../../shared/types";
import "./qft.css";

export default function QftGame() {
  const [settings, setSettings] = useState<GameSettings | null>(null);

  return (
    <div className="qft">
      {settings ? (
        <ComingSoon settings={settings} onBack={() => setSettings(null)} />
      ) : (
        <GameSetup
          title="Melody Detective"
          intro="Find the notes hidden in a sound. Compare the classical DFT/FFT with the Quantum Fourier Transform."
          onStart={setSettings}
        />
      )}
    </div>
  );
}
