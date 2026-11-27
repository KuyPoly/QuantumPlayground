// Page layout shared by every screen: top bar with navigation and profile, then the page content.

import type { ReactNode } from "react";
import { useRoute, type Route } from "../../app/router";
import { rankFor, useProfile } from "../store/profile";
import Link from "./Link";

const NAV: { to: Route; label: string }[] = [
  { to: "/", label: "Home" },
  { to: "/game1", label: "Treasure Hunt" },
  { to: "/game2", label: "Secret Code" },
  { to: "/game3", label: "Melody Detective" },
  { to: "/compare", label: "Compare" },
];

export default function Shell({ children }: { children: ReactNode }) {
  const route = useRoute();
  const xp = useProfile((s) => s.xp);

  return (
    <div className="shell">
      <header className="shell__bar">
        <Link to="/" className="shell__brand">
          Quantum Playground
        </Link>
        <nav className="shell__nav">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} className={item.to === route ? "is-active" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="shell__profile">
          {rankFor(xp)} · {xp} XP
        </div>
      </header>
      <main className="shell__main">{children}</main>
    </div>
  );
}
