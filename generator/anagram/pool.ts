import { MIN_WORD_LENGTH, type AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram, totalScore } from "../../games/anagram/scoring";
import type { AnagramDictionary } from "./dictionary";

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
 * Every playable Wordsmith puzzle, worked out from the dictionary ahead of time (`pnpm puzzles:build-pool`), so
 * publishing a puzzle is a pick from the pool rather than a search of the dictionary.
 */
export interface AnagramPool {
  /** Every letter set in the pool, as sorted letter strings such as "acelnrt", in alphabetical order. */
  letterSets: readonly string[];
  /** The pool's puzzle for a letter set, or undefined if the letter set isn't in the pool. */
  puzzleFor(letterSet: string): Promise<AnagramPuzzle | undefined>;
}

/**
 * The pool's files: an index of its letter sets, one per line, and its puzzles in shards of `POOL_SHARD_SIZE`, each
 * line a letter set then its words, separated by spaces. A publishing run loads the index and only the shards it
 * picks from, so it never compiles the whole pool.
 */
export interface AnagramPoolFiles {
  letterSets: string;
  shards: string[];
}

export const POOL_SHARD_SIZE = 128;

/** The index file's name in the pool's directory. */
export const POOL_LETTER_SETS_FILE = "letter-sets.txt";

/** A shard's file name in the pool's directory, such as "shard-03.txt". */
export function poolShardFile(shard: number): string {
  return `shard-${String(shard).padStart(2, "0")}.txt`;
}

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
 * dictionary words its letters make, with its pangrams, max score and a playable size. Too costly for the Worker, so it
 * runs over every pool puzzle in CI.
 */
export function findPoolPuzzleProblems(
  puzzle: AnagramPuzzle,
  dictionary: AnagramDictionary,
  bounds: PlayabilityBounds = DEFAULT_PLAYABILITY_BOUNDS,
): string[] {
  return [
    ...findWordListProblems(puzzle, dictionary),
    ...findPangramProblems(puzzle),
    ...findScoreProblems(puzzle),
    ...findPlayabilityProblems(puzzle, bounds),
  ];
}

export function isPlayable(puzzle: AnagramPuzzle, bounds: PlayabilityBounds): boolean {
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

function findPangramProblems(puzzle: AnagramPuzzle): string[] {
  const expected = puzzle.words.filter(isPangram);
  if (expected.length === 0) return ["has no pangram"];
  const matches =
    expected.length === puzzle.pangrams.length && expected.every((word, index) => puzzle.pangrams[index] === word);
  return matches ? [] : [`pangrams must be exactly ${expected.join(", ")}`];
}

function findScoreProblems(puzzle: AnagramPuzzle): string[] {
  const expected = totalScore(puzzle.words);
  return puzzle.maxScore === expected ? [] : [`maxScore must be ${expected}, got ${puzzle.maxScore}`];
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

export function isSortedAndUnique(values: readonly string[]): boolean {
  return values.every((value, index) => index === 0 || (values[index - 1] as string) < value);
}

export function formatAnagramPool(puzzles: readonly AnagramPuzzle[]): AnagramPoolFiles {
  const lines = puzzles.map((puzzle) => `${puzzle.letters.join("")} ${puzzle.words.join(" ")}\n`);
  return {
    letterSets: puzzles.map((puzzle) => `${puzzle.letters.join("")}\n`).join(""),
    shards: Array.from({ length: Math.ceil(lines.length / POOL_SHARD_SIZE) }, (_, shard) =>
      lines.slice(shard * POOL_SHARD_SIZE, (shard + 1) * POOL_SHARD_SIZE).join(""),
    ),
  };
}

/** Reads the pool from its letter-set index, loading each shard the first time one of its puzzles is asked for. */
export function readAnagramPool(letterSetsFile: string, loadShard: (shard: number) => Promise<string>): AnagramPool {
  const letterSets = letterSetsFile.split("\n").filter((line) => line.length > 0);
  const positionOf = new Map(letterSets.map((letterSet, position) => [letterSet, position]));
  const shards = new Map<number, Promise<string>>();

  function shardHolding(position: number): Promise<string> {
    const shard = Math.floor(position / POOL_SHARD_SIZE);
    const loaded = shards.get(shard) ?? loadShard(shard);
    shards.set(shard, loaded);
    return loaded;
  }

  return {
    letterSets,
    async puzzleFor(letterSet) {
      const position = positionOf.get(letterSet);
      if (position === undefined) return undefined;
      const line = (await shardHolding(position)).split("\n")[position % POOL_SHARD_SIZE];
      if (!line?.startsWith(`${letterSet} `))
        throw new Error(`The Wordsmith pool's shard doesn't match its index at "${letterSet}"`);
      return puzzleFromWords(letterSet, line.split(" ").slice(1));
    },
  };
}

function puzzleFromWords(letterSet: string, words: string[]): AnagramPuzzle {
  return { letters: [...letterSet], words, pangrams: words.filter(isPangram), maxScore: totalScore(words) };
}
