// Secret Code: setup screen, then the game. The game screen is not built yet.

import { useState } from "react";
import ComingSoon from "../../shared/ui/ComingSoon";
import GameSetup from "../../shared/ui/GameSetup";
import type { GameSettings } from "../../shared/types";
import "./bv.css";

export default function BvGame() {
  const [settings, setSettings] = useState<GameSettings | null>(null);

  return (
    <div className="bv">
      {settings ? (
        <ComingSoon settings={settings} onBack={() => setSettings(null)} />
      ) : (
        <GameSetup
          title="Secret Code"
          intro="Discover a hidden n-bit code. A classical solver needs n questions; Bernstein-Vazirani needs just one."
          onStart={setSettings}
        />
      )}
    </div>
  );
}
