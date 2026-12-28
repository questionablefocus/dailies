import type { AnagramOutcome } from "./anagram/outcome";
import type { GameSlug } from "./catalog";
import type { WordGuessOutcome } from "./word-guess/game";

/** Each game's play outcome, as its rules record it. */
interface GameOutcomes {
  "word-guess": WordGuessOutcome;
  anagram: AnagramOutcome;
}

export type GameOutcome<G extends GameSlug> = GameOutcomes[G];
