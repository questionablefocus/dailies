import type { GameSlug } from "../../games/catalog";

export interface GameTheme {
  /** A strip of the game's colour along the top of a card. */
  accent: string;
  /** Text in the game's colour. */
  text: string;
  /** A filled badge or bar in the game's colour. */
  fill: string;
  /** A pale badge in the game's colour. */
  soft: string;
}

/** Each game's colours, matching its board: Guesswork is blue, orange and slate; Wordsmith is teal. */
export const gameThemes: Record<GameSlug, GameTheme> = {
  "word-guess": {
    accent: "border-t-blue-600",
    text: "text-blue-700",
    fill: "bg-blue-600 text-white",
    soft: "bg-orange-100 text-orange-800",
  },
  anagram: {
    accent: "border-t-teal-700",
    text: "text-teal-800",
    fill: "bg-teal-700 text-white",
    soft: "bg-teal-100 text-teal-900",
  },
};
