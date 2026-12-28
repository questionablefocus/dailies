import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram, totalScore } from "../../games/anagram/scoring";
import { createSeededRandom, inRandomOrder, puzzleSeed } from "../seeded-random";
import type { AnagramDictionary } from "./dictionary";

export const ANAGRAM_GENERATOR_VERSION = "anagram@1";

/** How big a puzzle may be and still be fun: enough words to find, not an endless slog. */
export interface PlayabilityBounds {
  minWords: number;
  maxWords: number;
  minScore: number;
  maxScore: number;
}

export const DEFAULT_PLAYABILITY_BOUNDS: PlayabilityBounds = {
  minWords: 20,
  maxWords: 80,
  minScore: 50,
  maxScore: 400,
};

/**
 * Picks a random unused pangram letter set for the date, trying letter sets in a seeded
 * random order until one makes a playable puzzle.
 */
export function generateAnagramPuzzle(
  date: string,
  dictionary: AnagramDictionary,
  usedLetterSets: ReadonlySet<string>,
  bounds: PlayabilityBounds = DEFAULT_PLAYABILITY_BOUNDS,
): AnagramPuzzle {
  const random = createSeededRandom(puzzleSeed("anagram", date));
  for (const letterSet of inRandomOrder(dictionary.pangramLetterSets, random)) {
    if (usedLetterSets.has(letterSet)) continue;
    const puzzle = buildAnagramPuzzle(letterSet, dictionary);
    if (isPlayable(puzzle, bounds)) return puzzle;
  }
  throw new Error("No unused Wordsmith letter set makes a playable puzzle");
}

/** Builds the puzzle for a letter set given as a sorted string, such as "acelnrt". */
function buildAnagramPuzzle(letterSet: string, dictionary: AnagramDictionary): AnagramPuzzle {
  const letters = [...letterSet];
  const words = dictionary.wordsMakeableFrom(letters);
  return {
    letters,
    words,
    pangrams: words.filter(isPangram),
    maxScore: totalScore(words),
  };
}

function isPlayable(puzzle: AnagramPuzzle, bounds: PlayabilityBounds): boolean {
  return (
    puzzle.words.length >= bounds.minWords &&
    puzzle.words.length <= bounds.maxWords &&
    puzzle.maxScore >= bounds.minScore &&
    puzzle.maxScore <= bounds.maxScore
  );
}
