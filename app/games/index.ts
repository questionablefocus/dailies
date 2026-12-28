import type { GameSlug } from "../../games/catalog";
import { wordsmithUi } from "./anagram/ui";
import type { GameUi } from "./game-ui";
import { guessworkUi } from "./word-guess/ui";

/** Every game's UI for pages outside the game itself, such as the home and stats pages. */
export const gameUis: { [G in GameSlug]: GameUi<G> } = {
  "word-guess": guessworkUi,
  anagram: wordsmithUi,
};
