// Shared UI: Menu. Game top bar: a parchment title pill, a slot (e.g. Stepper), then wood buttons for sound, help and back.

import { useState, type ReactNode } from "react";
import type { GameId } from "../types";
import { isSoundOn, setSoundOn } from "./audio";

const svg = (children: ReactNode, strokeWidth = 1.8) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const GAME_ICONS: Record<GameId | "compare", ReactNode> = {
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
  compare: svg(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />),
};

/** Small UI icons, one stroke style. */
export const ICONS = {
  back: svg(<path d="M19 12H5M11 6l-6 6 6 6" />, 2.4),
  next: svg(<path d="M5 12h14M13 6l6 6-6 6" />, 2.4),
  help: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01" />
    </>,
    2.2,
  ),
  sound: svg(<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />, 2.2),
  mute: svg(<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6" />, 2.2),
  undo: svg(<path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />, 2.4),
  reset: svg(<path d="M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0 0 12.4 2.5M18.5 9A7 7 0 0 0 6.1 6.5" />, 2.2),
  user: svg(
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>,
    2.2,
  ),
  bot: svg(
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V4M9 13v1M15 13v1M2 13v3M22 13v3" />
    </>,
    2.2,
  ),
  atom: svg(
    <>
      <circle cx="12" cy="12" r="1.5" />
      <ellipse cx="12" cy="12" rx="10" ry="4" />
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
    </>,
    1.8,
  ),
  check: svg(<path d="M5 12.5l4.5 4.5L19 7" />, 3),
  cross: svg(<path d="M6 6l12 12M18 6L6 18" />, 3),
};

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
    <header className="mx-3 mt-3 flex items-center gap-2 sm:mx-4 sm:gap-3">
      <button className="btn size-10 flex-none px-0" onClick={onBack} aria-label="Back">
        {ICONS.back}
      </button>
      <div className="flex min-w-0 items-center gap-2.5 rounded-full border-2 border-wood-d bg-paper/95 py-1 pr-4 pl-1.5">
        <span className="hidden size-8 flex-none place-items-center rounded-full bg-wood text-ink sm:grid [&_svg]:size-[18px]">{GAME_ICONS[game]}</span>
        <div className="min-w-0 leading-tight">
          <b className="block truncate font-display text-[17px] font-bold">{title}</b>
          <span className="block truncate text-xs text-ink-soft">{subtitle}</span>
        </div>
      </div>
      {children}
      <div className="ml-auto flex items-center gap-2">
        <button className="btn h-10 px-3" aria-pressed={sound} onClick={toggleSound}>
          {sound ? ICONS.sound : ICONS.mute}
          <span className="hidden sm:inline">Sound</span>
        </button>
        {onHelp && (
          <button className="btn h-10 px-3" onClick={onHelp} aria-label="How to play">
            {ICONS.help}
            <span className="hidden sm:inline">How to play</span>
          </button>
        )}
      </div>
    </header>
  );
}
