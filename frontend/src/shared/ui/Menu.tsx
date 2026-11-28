// Shared UI: Menu. Game header bar: back, game icon and title, a slot (e.g. Stepper), sound and help.

import { useState, type ReactNode } from "react";
import type { GameId } from "../types";
import { isSoundOn, setSoundOn } from "./audio";
import "./ui.css";

const svg = (children: ReactNode, strokeWidth = 1.8) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const GAME_ICONS: Record<GameId, ReactNode> = {
  grover: svg(
    <>
      <path d="M3 11h18v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M3 11V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2" />
      <path d="M10 11v3h4v-3" />
    </>,
  ),
  bv: svg(
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 4v5.5M12 14.5V20M4 12h5.5M14.5 12H20" />
    </>,
  ),
  qft: svg(<path d="M4 14v4M8 8v10M12 11v7M16 5v13M20 12v6" />),
};

const BACK = svg(<path d="M19 12H5M11 6l-6 6 6 6" />, 2);
const HELP = svg(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01" />
  </>,
  2,
);

interface Props {
  game: GameId;
  title: string;
  subtitle: string;
  onBack: () => void;
  onHelp?: () => void;
  children?: ReactNode;
}

export default function Menu({ game, title, subtitle, onBack, onHelp, children }: Props) {
  const [sound, setSound] = useState(isSoundOn);
  const toggleSound = () => {
    setSoundOn(!sound);
    setSound(!sound);
  };

  return (
    <header className="bar">
      <button className="icon-btn" onClick={onBack} aria-label="Back">
        {BACK}
      </button>
      <span className="gicon">{GAME_ICONS[game]}</span>
      <div className="gtitle">
        <b>{title}</b>
        <span>{subtitle}</span>
      </div>
      {children}
      <div className="bar-r">
        <div className="seg">
          <button className={sound ? "on" : undefined} aria-pressed={sound} onClick={toggleSound}>
            Sound
          </button>
        </div>
        {onHelp && (
          <button className="icon-btn" onClick={onHelp} aria-label="How to play">
            {HELP}
          </button>
        )}
      </div>
    </header>
  );
}
