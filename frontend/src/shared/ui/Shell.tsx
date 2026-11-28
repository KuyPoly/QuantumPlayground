// Page layout shared by every screen: the island behind, the page content centred in one screen, and a Home
// button off the home page. A full-screen game (an element with class "game-screen") drops the padding and the button.

import type { ReactNode } from "react";
import { useRoute } from "../../app/router";
import IslandScene from "./IslandScene";
import Link from "./Link";
import { ICONS } from "./Menu";

export default function Shell({ children }: { children: ReactNode }) {
  const route = useRoute();

  return (
    <div className="group/shell">
      <IslandScene ornaments={route === "/"} />
      <main className="relative mx-auto flex min-h-dvh max-w-6xl flex-col justify-start px-4 pt-2 pb-4 sm:px-6 sm:pt-3 group-has-[.game-screen]/shell:block group-has-[.game-screen]/shell:max-w-none group-has-[.game-screen]/shell:p-0">
        {route !== "/" && (
          <Link to="/" className="btn absolute top-3 left-4 z-10 sm:left-6 group-has-[.game-screen]/shell:hidden">
            {ICONS.back} Home
          </Link>
        )}
        {children}
      </main>
    </div>
  );
}
