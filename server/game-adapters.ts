import { parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";

/** What the server needs from each game's rules, so contexts can treat every game the same way. */
export interface GameAdapter {
  /** Returns the definition if it has the shape this game's puzzles need. */
  parseDefinition(definition: unknown): unknown;
}

const gameAdapters: Record<GameSlug, GameAdapter> = {
  "word-guess": { parseDefinition: parseWordGuessPuzzle },
  anagram: { parseDefinition: parseAnagramPuzzle },
};

export function adapterFor(game: GameSlug): GameAdapter {
  return gameAdapters[game];
}
