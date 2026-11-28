// Home screen: the island sign, the Captain's welcome, and a plank for each game plus Compare. Fits in one screen.

import { useEffect, useState, type ReactNode } from "react";
import { checkHealth } from "../../shared/api/client";
import Link from "../../shared/ui/Link";
import { GAME_ICONS } from "../../shared/ui/Menu";
import Parrot from "../../shared/ui/Parrot";
import type { Route } from "../../app/router";

const CARDS: { to: Route; icon: ReactNode; title: string; tag: string; blurb: string; cta: string }[] = [
  { to: "/game1", icon: GAME_ICONS.grover, title: "Treasure Hunt", tag: "Grover's search", blurb: "Find one chest among many, fast.", cta: "Play" },
  { to: "/game2", icon: GAME_ICONS.bv, title: "Secret Code", tag: "Bernstein–Vazirani", blurb: "Crack a hidden code in one question.", cta: "Play" },
  { to: "/game3", icon: GAME_ICONS.qft, title: "Melody Detective", tag: "Quantum Fourier Transform", blurb: "Hear the notes inside a sound.", cta: "Play" },
  { to: "/compare", icon: GAME_ICONS.compare, title: "Compare", tag: "Your results", blurb: "Classical vs quantum cost, and your matches.", cta: "Open" },
];

const STATUS = {
  checking: { dot: "bg-ink-soft motion-safe:animate-pulse", text: "checking…" },
  online: { dot: "bg-ok", text: "online" },
  offline: { dot: "bg-red", text: "offline" },
};

export default function Home() {
  const [backend, setBackend] = useState<keyof typeof STATUS>("checking");

  useEffect(() => {
    checkHealth()
      .then(() => setBackend("online"))
      .catch(() => setBackend("offline"));
  }, []);

  return (
    <>
      <h1 className="sign mb-5 sm:mb-8">Quantum Playground</h1>

      <div className="grid items-center gap-4 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:gap-8">
        <div className="flex flex-col">
          <div className="bubble max-md:flex-row max-md:items-center max-md:after:hidden">
            <Parrot className="w-14 md:hidden" />
            <div className="flex flex-col gap-2">
              <p className="m-0 font-display text-xl leading-tight font-bold sm:text-2xl">Learn quantum algorithms by playing them</p>
              <p className="m-0 text-[15px] text-ink-soft">Race the quantum algorithm against a classical computer, and see how noise changes the result.</p>
            </div>
          </div>
          <Parrot className="mt-5 ml-2 hidden w-32 motion-safe:animate-bob md:block lg:w-40" />
        </div>

        <nav className="grid grid-cols-2 gap-3 sm:gap-4" aria-label="Games">
          {CARDS.map((c) => (
            <Link
              key={c.to}
              to={c.to}
              className="card group gap-1.5 p-3 no-underline transition duration-200 ease-out hover:-translate-y-1 hover:bg-paper sm:p-4 motion-safe:animate-rise"
            >
              <span className="flex items-center gap-3">
                <span className="grid size-11 flex-none place-items-center rounded-full border-3 border-wood-d bg-wood text-ink transition duration-300 ease-bounce group-hover:-rotate-8 sm:size-13 [&_svg]:size-5 sm:[&_svg]:size-6">
                  {c.icon}
                </span>
                <span className="min-w-0">
                  <h2 className="m-0 text-lg leading-tight font-bold sm:text-[22px]">{c.title}</h2>
                  <span className="block text-xs leading-tight font-semibold text-ink-soft sm:text-sm">{c.tag}</span>
                </span>
              </span>
              <p className="m-0 hidden flex-1 text-sm text-ink-soft sm:block">{c.blurb}</p>
              <span
                className="mt-auto inline-flex items-center gap-1.5 self-start rounded-[10px] border-3 border-gold-d bg-gold px-3 py-1 font-display text-[15px] font-semibold text-ink shadow-[0_3px_0_rgb(90_55_20/0.5)] transition-[gap] group-hover:gap-2.5 [&_svg]:size-4">
                {c.cta}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <p className="mt-5 inline-flex items-center gap-2 self-center rounded-full border-2 border-wood-d bg-paper/95 px-4 py-1 text-sm text-ink-soft sm:mt-8">
        Backend: <span className={`inline-block size-2.5 rounded-full ${STATUS[backend].dot}`} aria-hidden="true" /> <b className="text-ink">{STATUS[backend].text}</b>
      </p>
    </>
  );
}
