import { fnv1a } from "../fnv1a";
import { GOAL_WORD_COUNT, MIN_WORD_LENGTH, type AnagramPuzzle } from "./puzzle";
import { isPangram } from "./scoring";

/**
 * Endings that make one word from another, and how the word before the ending can differ from the listed word: "races",
 * "raced" and "racing" from "race", "opaquer" from "opaque", "chapped" and "scanning" from "chap" and "scan" (a
 * doubled last letter), "cheerier" and "candied" from "cheery" and "candy" (y turned into i).
 */
const INFLECTIONS: readonly { ending: string; stemChanges: readonly StemChange[] }[] = [
  { ending: "s", stemChanges: ["none"] },
  { ending: "es", stemChanges: ["none", "y-to-i"] },
  { ending: "d", stemChanges: ["none"] },
  { ending: "ed", stemChanges: ["none", "dropped-e", "doubled", "y-to-i"] },
  { ending: "ing", stemChanges: ["none", "dropped-e", "doubled"] },
  { ending: "r", stemChanges: ["none"] },
  { ending: "er", stemChanges: ["none", "doubled", "y-to-i"] },
  { ending: "st", stemChanges: ["none"] },
  { ending: "est", stemChanges: ["none", "doubled", "y-to-i"] },
  { ending: "ly", stemChanges: ["none", "y-to-i"] },
];

type StemChange = "none" | "dropped-e" | "doubled" | "y-to-i";

/** The listed word a word's stem (the word without its ending) would come from, if the stem changed this way. */
function listedFormOf(stem: string, change: StemChange): string | undefined {
  switch (change) {
    case "none":
      return stem;
    case "dropped-e":
      return `${stem}e`;
    case "doubled":
      return /([^aeiou])\1$/.test(stem) ? stem.slice(0, -1) : undefined;
    case "y-to-i":
      return stem.endsWith("i") ? `${stem.slice(0, -1)}y` : undefined;
  }
}

/**
 * The puzzle's goal words, shortest first: the ones stored in its definition, or for a puzzle published before goal
 * words were stored (every Wordsmith puzzle up to `anagram@2`), the ones `derivedGoalWordsOf` works out from it. Worked
 * out once per puzzle object, however often it's asked for.
 */
export function goalWordsOf(puzzle: AnagramPuzzle): readonly string[] {
  if (puzzle.goalWords !== undefined) return puzzle.goalWords;
  let goalWords = derivedGoalWordsByPuzzle.get(puzzle);
  if (goalWords === undefined) {
    goalWords = derivedGoalWordsOf(puzzle);
    derivedGoalWordsByPuzzle.set(puzzle, goalWords);
  }
  return goalWords;
}

const derivedGoalWordsByPuzzle = new WeakMap<AnagramPuzzle, readonly string[]>();

/**
 * The lengths the goal words chosen for new puzzles aim for, weighted towards short words (the user's request,
 * 2026-12-30: the first rule made the day harder than needed). A slot with no word of its length left takes the
 * closest length, the shorter of two equally close.
 */
export const GOAL_WORD_LENGTHS = [4, 4, 5, 5, 5, 6, 7] as const;

/**
 * Goal words for a new puzzle, which the maker stores in its definition: one word for each of `GOAL_WORD_LENGTHS`,
 * filled shortest first. A pangram is taken only when nothing else is left. Within a length, a word that isn't another
 * listed word plus an ending ("races", "raced", "racer") comes first, then fewer repeated letters, then a hash of the
 * letters and the word. Sorted by length, then by preference.
 */
export function chooseGoalWords(puzzle: AnagramPuzzle): string[] {
  const candidates = candidatesInPreferenceOrder(puzzle);
  const chosen: Candidate[] = [];
  for (const length of GOAL_WORD_LENGTHS) {
    const best = candidates
      .filter((candidate) => !chosen.includes(candidate))
      .toSorted((a, b) => compareForShortSlot(a, b, length))[0];
    if (best !== undefined) chosen.push(best);
  }
  return wordsByLengthThenPreference(candidates, chosen);
}

/** Pangrams last, then the closest length (the shorter of two equally close), then preference within a length. */
function compareForShortSlot(a: Candidate, b: Candidate, length: number): number {
  return (
    Number(isPangram(a.word)) - Number(isPangram(b.word)) ||
    Math.abs(a.word.length - length) - Math.abs(b.word.length - length) ||
    a.word.length - b.word.length
  );
}

/**
 * Goal words as the first rule chose them, for puzzles published before goal words were stored: seven of its words,
 * from the shortest length (4) up to the puzzle's shortest pangram, which is the longest goal word. The other six aim
 * for lengths spread evenly between, such as 4, 5, 5, 6, 6, 7 below a 7-letter pangram. For each, a word that isn't
 * another listed word plus an ending is taken whenever one is left, even at a nearby length, over an exact length; then
 * the closest length; then fewer repeated letters; then a hash of the letters and the word.
 *
 * Those puzzles don't store their goal words, so this choice is part of every one of them: changing this function
 * changes the goal of puzzles already played, so it is frozen (the golden test in `goal-words.test.ts` and the pool
 * digest fail if it changes). New rules go in `chooseGoalWords`, whose words are stored. Sorted by length, then by
 * preference.
 */
function derivedGoalWordsOf(puzzle: AnagramPuzzle): readonly string[] {
  const candidates = candidatesInPreferenceOrder(puzzle);
  const pangramLength = Math.min(...puzzle.words.filter(isPangram).map((word) => word.length));
  const pangram = candidates.find(({ word }) => isPangram(word) && word.length === pangramLength)!;

  const chosen = [pangram];
  for (const length of otherSlotLengths(pangramLength).toSorted((a, b) => b - a)) {
    const unchosen = candidates.filter((candidate) => !chosen.includes(candidate));
    const best = unchosen.toSorted((a, b) => compareForSlot(a, b, length, pangramLength))[0];
    if (best !== undefined) chosen.push(best);
  }
  return wordsByLengthThenPreference(candidates, chosen);
}

/** The puzzle's words, non-inflected first, then by `order`. Sorting is stable, so later sorts keep this within ties. */
function candidatesInPreferenceOrder(puzzle: AnagramPuzzle): Candidate[] {
  const listed = new Set(puzzle.words);
  const letters = puzzle.letters.join("");
  return puzzle.words
    .map((word) => ({ word, inflected: isInflectionOfListedWord(word, listed), order: orderOf(word, letters) }))
    .toSorted((a, b) => Number(a.inflected) - Number(b.inflected) || compareOrder(a.order, b.order));
}

function wordsByLengthThenPreference(candidates: readonly Candidate[], chosen: readonly Candidate[]): string[] {
  return candidates
    .filter((candidate) => chosen.includes(candidate))
    .map(({ word }) => word)
    .toSorted((a, b) => a.length - b.length);
}

interface Candidate {
  word: string;
  inflected: boolean;
  order: Order;
}

/** The lengths the six goal words besides the pangram aim for: evenly spaced from 4 up to the pangram's length. */
function otherSlotLengths(pangramLength: number): number[] {
  const step = (pangramLength - MIN_WORD_LENGTH) / (GOAL_WORD_COUNT - 1);
  return Array.from({ length: GOAL_WORD_COUNT - 1 }, (_, index) => MIN_WORD_LENGTH + Math.round(index * step));
}

/** Words no longer than the pangram, then words that aren't inflections, then the closest length, then `order`. */
function compareForSlot(a: Candidate, b: Candidate, length: number, pangramLength: number): number {
  return (
    Number(a.word.length > pangramLength) - Number(b.word.length > pangramLength) ||
    Number(a.inflected) - Number(b.inflected) ||
    Math.abs(a.word.length - length) - Math.abs(b.word.length - length) ||
    compareOrder(a.order, b.order)
  );
}

type Order = readonly [repeatedLetters: number, hash: number];

function orderOf(word: string, letters: string): Order {
  return [word.length - new Set(word).size, fnv1a(`${letters}:${word}`)];
}

function compareOrder(a: Order, b: Order): number {
  return a[0] - b[0] || a[1] - b[1];
}

function isInflectionOfListedWord(word: string, listed: ReadonlySet<string>): boolean {
  return INFLECTIONS.some(({ ending, stemChanges }) => {
    if (!word.endsWith(ending)) return false;
    const stem = word.slice(0, -ending.length);
    return stemChanges.some((change) => {
      const listedForm = listedFormOf(stem, change);
      return listedForm !== undefined && listed.has(listedForm);
    });
  });
}
