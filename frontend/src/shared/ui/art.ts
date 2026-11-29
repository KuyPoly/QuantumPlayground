// Pirate island artwork (transparent PNGs in assets/pirate_ui_elements), imported once so every page can reuse it.

import buttonHome from "../../assets/pirate_ui_elements/button_home.png";
import buttonRestart from "../../assets/pirate_ui_elements/button_restart.png";
import compass from "../../assets/pirate_ui_elements/compass.png";
import ribbonGreen from "../../assets/pirate_ui_elements/ribbon_green.png";
import ribbonRed from "../../assets/pirate_ui_elements/ribbon_red.png";
import ribbonYellow from "../../assets/pirate_ui_elements/ribbon_yellow.png";
import telescope from "../../assets/pirate_ui_elements/telescope.png";
import treasureChest from "../../assets/pirate_ui_elements/treasure_chest.png";
import treasureMap from "../../assets/pirate_ui_elements/treasure_map.png";
import trophy from "../../assets/pirate_ui_elements/trophy.png";
import type { GameId } from "../types";

/** One picture per game (and Compare): chest = Grover, compass = BV, telescope = QFT, map = Compare. */
export const GAME_ART: Record<GameId | "compare", string> = {
  grover: treasureChest,
  bv: compass,
  qft: telescope,
  compare: treasureMap,
};

/** Result screen ribbon colour for each winner. */
export const RIBBONS = { user: ribbonGreen, quantum: ribbonYellow, bot: ribbonRed } as const;

export const ART = { trophy, buttonHome, buttonRestart };
