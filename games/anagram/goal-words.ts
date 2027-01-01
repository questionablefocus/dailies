import { fnv1a } from "../fnv1a";
import { derivedGoalWordsOf } from "./derived-goal-words";
import type { AnagramPuzzle } from "./puzzle";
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
 * words were stored (every Wordsmith puzzle up to `anagram@2`), the ones the first rule works out from it
 * (`derived-goal-words.ts`, frozen). Worked out once per puzzle object, however often it's asked for.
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
 * The lengths the goal words aim for, weighted towards 4-letter words. Puzzles already published keep the goal words
 * they stored.
 */
const GOAL_WORD_LENGTHS = [4, 4, 4, 4, 5, 6, 7] as const;

/** What keeps a word from being a goal word, though it still scores. */
export interface GoalWordExclusions {
  /** Words never the day's Guesswork word, their forms, and spellings only American English uses ("color"). */
  neverGoalWords: ReadonlySet<string>;
  /** Each American spelling's British spelling ("color" to "colour"), where a puzzle could list both. */
  britishSpellings: ReadonlyMap<string, string>;
}

/**
 * Goal words for a new puzzle, which the maker stores in its definition: one word for each of `GOAL_WORD_LENGTHS`,
 * filled shortest first. A slot with no word of its length left takes the closest length, the shorter of two equally
 * close. A pangram is taken only when nothing else is left. Within a length, a word that isn't another listed word plus
 * an ending ("races", "raced", "racer") comes first, then fewer repeated letters, then a hash of the letters and the
 * word. Sorted by length, then by preference. A word in `neverGoalWords` is never chosen (it still scores): a goal
 * word is shown to every player, like the day's Guesswork word, so it's held to the same bar. Nor is an American
 * spelling whose British spelling the puzzle also lists (`britishSpellings`), so one word never takes two goals, and
 * the British spelling is the one that can.
 *
 * It runs in the publishing Cron Trigger, inside the Workers Free plan's 10 ms of CPU, so each word's attributes are
 * worked out once and each slot is one pass over the words left.
 */
export function chooseGoalWords(
  puzzle: AnagramPuzzle,
  { neverGoalWords, britishSpellings }: GoalWordExclusions,
): string[] {
  const listed = new Set(puzzle.words);
  const hasBritishSpellingListed = (word: string) => {
    const british = britishSpellings.get(word);
    return british !== undefined && listed.has(british) && !neverGoalWords.has(british);
  };
  const unchosen = candidatesInPreferenceOrder(puzzle).filter(
    ({ word }) => !neverGoalWords.has(word) && !hasBritishSpellingListed(word),
  );
  const chosen: Candidate[] = [];
  for (const length of GOAL_WORD_LENGTHS) {
    const best = bestForSlot(unchosen, length);
    if (best === undefined) break;
    chosen.push(best);
    unchosen.splice(unchosen.indexOf(best), 1);
  }
  return chosen.toSorted((a, b) => a.length - b.length || a.preference - b.preference).map(({ word }) => word);
}

interface Candidate {
  word: string;
  length: number;
  pangram: boolean;
  /** The word's place in preference order, 0 first. */
  preference: number;
}

/**
 * The puzzle's words in preference order: words that aren't another listed word plus an ending first, then fewer
 * repeated letters, then a hash of the letters and the word.
 */
function candidatesInPreferenceOrder(puzzle: AnagramPuzzle): Candidate[] {
  const listed = new Set(puzzle.words);
  const letters = puzzle.letters.join("");
  return puzzle.words
    .map((word) => ({
      word,
      inflected: isInflectionOfListedWord(word, listed),
      repeatedLetters: word.length - new Set(word).size,
      hash: fnv1a(`${letters}:${word}`),
    }))
    .toSorted(
      (a, b) => Number(a.inflected) - Number(b.inflected) || a.repeatedLetters - b.repeatedLetters || a.hash - b.hash,
    )
    .map(({ word }, preference) => ({ word, length: word.length, pangram: isPangram(word), preference }));
}

/** The first candidate, in preference order, of those that suit a slot best (`compareForSlot`). */
function bestForSlot(candidates: readonly Candidate[], length: number): Candidate | undefined {
  let best: Candidate | undefined;
  for (const candidate of candidates) {
    if (best === undefined || compareForSlot(candidate, best, length) < 0) best = candidate;
  }
  return best;
}

/** Pangrams last, then the closest length, then the shorter of two equally close. */
function compareForSlot(a: Candidate, b: Candidate, length: number): number {
  return (
    Number(a.pangram) - Number(b.pangram) ||
    Math.abs(a.length - length) - Math.abs(b.length - length) ||
    a.length - b.length
  );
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
