import { MIN_WORD_LENGTH, type AnagramPuzzle } from "../../games/anagram/puzzle";
import { isSortedAndUnique } from "../sorted";
import type { SpellingPair } from "../words/spelling-pairs";
import { formsOf } from "../words/word-forms";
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

/**
 * The words puzzles are made from: the dictionary of common words, which score, and the less common words accepted as
 * bonus words (none of them in the dictionary).
 */
export interface AnagramWordSources {
  dictionary: AnagramDictionary;
  bonusWords: AnagramDictionary;
}

/**
 * The pairs of American and British spellings that some puzzle lists both of, so `chooseGoalWords` never takes both.
 */
export function findSpellingPairsInPuzzles(puzzles: readonly AnagramPuzzle[], pairs: readonly SpellingPair[]) {
  const listedTogether = (pair: SpellingPair) =>
    puzzles.some((puzzle) => puzzle.words.includes(pair.american) && puzzle.words.includes(pair.british));
  return pairs.filter(listedTogether);
}

/**
 * The words never chosen as goal words, sorted: every dictionary word that is a word never the day's Guesswork word
 * (`excluded-answers.txt`: "nappy", "spank", "noose"...) or one of its forms with up to two endings ("spankings"),
 * and every spelling only American English uses ("color", "math"). A goal word is shown to every player, like the
 * day's word, so it's held to the same bar; the words still score.
 */
export function findNeverGoalWords(
  excludedAnswers: readonly string[],
  americanOnlySpellings: readonly string[],
  dictionary: AnagramDictionary,
): string[] {
  const words = new Set(
    [...excludedAnswers.flatMap(formsOf).flatMap(formsOf), ...americanOnlySpellings].filter((word) =>
      dictionary.has(word),
    ),
  );
  return [...words].toSorted();
}

/**
 * Every 7-letter set that spells a pangram and makes a playable puzzle, with its bonus words, in letter-set order. Only
 * the dictionary's words decide whether a puzzle is playable.
 */
export function findPlayablePuzzles(
  { dictionary, bonusWords }: AnagramWordSources,
  bounds: PlayabilityBounds = DEFAULT_PLAYABILITY_BOUNDS,
): AnagramPuzzle[] {
  return dictionary.pangramLetterSets.flatMap((letterSet) => {
    const letters = [...letterSet];
    const puzzle = puzzleFromWords(
      letterSet,
      dictionary.wordsMakeableFrom(letters),
      bonusWords.wordsMakeableFrom(letters),
    );
    return isPlayable(puzzle, bounds) ? [puzzle] : [];
  });
}

/**
 * Everything wrong with a pool puzzle, checked against the whole word lists: its word list must be exactly the
 * dictionary words its letters make, and its bonus words exactly the bonus words they make, with a pangram and a
 * playable size. Too costly for the Worker, so it runs over pool puzzles in CI. (Pangrams and max score aren't checked:
 * reading the pool works them out from the words.)
 */
export function findPoolPuzzleProblems(
  puzzle: AnagramPuzzle,
  { dictionary, bonusWords }: AnagramWordSources,
  bounds: PlayabilityBounds = DEFAULT_PLAYABILITY_BOUNDS,
): string[] {
  return [
    ...findWordListProblems(puzzle, dictionary),
    ...findBonusWordProblems(puzzle, bonusWords),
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

function findBonusWordProblems(puzzle: AnagramPuzzle, bonusWords: AnagramDictionary): string[] {
  const listed = puzzle.bonusWords;
  const expected = bonusWords.wordsMakeableFrom(puzzle.letters);
  const expectedSet = new Set(expected);
  const listedSet = new Set(listed);
  return [
    ...describeWords(
      listed.filter((word) => !expectedSet.has(word)),
      "listed as bonus words that aren't bonus words the letters make",
    ),
    ...describeWords(
      expected.filter((word) => !listedSet.has(word)),
      "missing from the bonus words",
    ),
    ...(isSortedAndUnique(listed) ? [] : ["bonus words must be sorted with no duplicates"]),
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
