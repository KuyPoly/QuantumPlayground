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
      <main className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center px-4 py-2.5 sm:px-6 sm:py-4 group-has-[.game-screen]/shell:block group-has-[.game-screen]/shell:max-w-none group-has-[.game-screen]/shell:p-0">
        {route !== "/" && (
          <Link to="/" className="btn mb-2 self-start group-has-[.game-screen]/shell:hidden">
            {ICONS.back} Home
          </Link>
        )}
        {children}
      </main>
    </div>
  );
}
