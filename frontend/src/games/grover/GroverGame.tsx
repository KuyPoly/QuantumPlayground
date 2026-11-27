// Treasure Hunt: setup screen, then the game. The game screen is not built yet.

import { useState } from "react";
import ComingSoon from "../../shared/ui/ComingSoon";
import GameSetup from "../../shared/ui/GameSetup";
import type { GameSettings } from "../../shared/types";
import "./grover.css";

export default function GroverGame() {
  const [settings, setSettings] = useState<GameSettings | null>(null);

  return (
    <div className="grover">
      {settings ? (
        <ComingSoon settings={settings} onBack={() => setSettings(null)} />
      ) : (
        <GameSetup
          title="Treasure Hunt"
          intro="Find the hidden treasure among 2^n chests. Grover's search needs about √N looks; a classical search needs about N/2."
          onStart={setSettings}
        />
      )}
    </div>
  );
}
