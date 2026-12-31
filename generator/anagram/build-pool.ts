import { MIN_WORD_LENGTH, type AnagramPuzzle } from "../../games/anagram/puzzle";
import { isSortedAndUnique } from "../sorted";
import type { AnagramDictionary } from "./dictionary";
import { puzzleFromWords } from "./pool";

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

/** Every 7-letter set that spells a pangram and makes a playable puzzle, in letter-set order. */
export function findPlayablePuzzles(
  dictionary: AnagramDictionary,
  bounds: PlayabilityBounds = DEFAULT_PLAYABILITY_BOUNDS,
): AnagramPuzzle[] {
  return dictionary.pangramLetterSets
    .map((letterSet) => puzzleFromWords(letterSet, dictionary.wordsMakeableFrom([...letterSet])))
    .filter((puzzle) => isPlayable(puzzle, bounds));
}

/**
 * Everything wrong with a pool puzzle, checked against the whole dictionary: its word list must be exactly the
 * dictionary words its letters make, with a pangram and a playable size. Too costly for the Worker, so it runs over
 * pool puzzles in CI. (Pangrams and max score aren't checked: reading the pool works them out from the words.)
 */
export function findPoolPuzzleProblems(
  puzzle: AnagramPuzzle,
  dictionary: AnagramDictionary,
  bounds: PlayabilityBounds = DEFAULT_PLAYABILITY_BOUNDS,
): string[] {
  return [
    ...findWordListProblems(puzzle, dictionary),
    ...(puzzle.pangrams.length > 0 ? [] : ["has no pangram"]),
    ...findPlayabilityProblems(puzzle, bounds),
  ];
}

function isPlayable(puzzle: AnagramPuzzle, bounds: PlayabilityBounds): boolean {
  return (
    puzzle.words.length >= bounds.minWords &&
    puzzle.words.length <= bounds.maxWords &&
    puzzle.maxScore >= bounds.minScore &&
    puzzle.maxScore <= bounds.maxScore
  );
}

function findWordListProblems(puzzle: AnagramPuzzle, dictionary: AnagramDictionary): string[] {
  const listed = new Set(puzzle.words);
  const expected = dictionary.wordsMakeableFrom(puzzle.letters);
  const missing = expected.filter((word) => !listed.has(word));
  const tooShort = puzzle.words.filter((word) => word.length < MIN_WORD_LENGTH);
  const usesOtherLetters = puzzle.words.filter((word) => ![...word].every((letter) => puzzle.letters.includes(letter)));
  const notInDictionary = puzzle.words.filter((word) => !dictionary.has(word));

  return [
    ...describeWords(tooShort, `shorter than ${MIN_WORD_LENGTH} letters`),
    ...describeWords(usesOtherLetters, "using letters outside the puzzle"),
    ...describeWords(notInDictionary, "not in the dictionary"),
    ...describeWords(missing, "missing from the word list"),
    ...(isSortedAndUnique(puzzle.words) ? [] : ["words must be sorted with no duplicates"]),
  ];
}

function findPlayabilityProblems(puzzle: AnagramPuzzle, bounds: PlayabilityBounds): string[] {
  const problems: string[] = [];
  const wordCount = puzzle.words.length;
  if (wordCount < bounds.minWords || wordCount > bounds.maxWords) {
    problems.push(`has ${wordCount} words, outside ${bounds.minWords}–${bounds.maxWords}`);
  }
  if (puzzle.maxScore < bounds.minScore || puzzle.maxScore > bounds.maxScore) {
    problems.push(`max score ${puzzle.maxScore} is outside ${bounds.minScore}–${bounds.maxScore}`);
  }
  return problems;
}

function describeWords(words: string[], problem: string): string[] {
  if (words.length === 0) return [];
  const count = words.length === 1 ? "1 word" : `${words.length} words`;
  return [`${count} ${problem}: ${words.join(", ")}`];
}
