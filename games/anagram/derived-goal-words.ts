import { fnv1a } from "../fnv1a";
import type { AnagramPuzzle } from "./puzzle";
import { isPangram } from "./scoring";

/*
 * Goal words as the first rule chose them, for puzzles published before goal words were stored (up to `anagram@2`).
 * Those puzzles don't store their goal words, so this choice is part of every one of them: changing anything in this
 * module changes the goal of puzzles already played. It is frozen, pinned by the golden lines in `goal-words.test.ts`
 * and the pool digest in `generator/node/anagram-goal-words.test.ts`, and shares nothing with the live rule in
 * `goal-words.ts` but the puzzle's shape, `isPangram` and `fnv1a` (which scoring and seeding pin too).
 */

const GOAL_WORD_COUNT = 7;
const MIN_WORD_LENGTH = 4;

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
 * Seven of the puzzle's words, from the shortest length (4) up to the puzzle's shortest pangram, which is the longest
 * goal word. The other six aim for lengths spread evenly between, such as 4, 5, 5, 6, 6, 7 below a 7-letter pangram.
 * For each, a word that isn't another listed word plus an ending ("races", "raced", "racer") is taken whenever one is
 * left, even at a nearby length, over an exact length; then the closest length; then fewer repeated letters; then a
 * hash of the letters and the word. Sorted by length, then by preference.
 */
export function derivedGoalWordsOf(puzzle: AnagramPuzzle): readonly string[] {
  const listed = new Set(puzzle.words);
  const letters = puzzle.letters.join("");
  const candidates = puzzle.words
    .map((word) => ({ word, inflected: isInflectionOfListedWord(word, listed), order: orderOf(word, letters) }))
    .toSorted((a, b) => Number(a.inflected) - Number(b.inflected) || compareOrder(a.order, b.order));
  const pangramLength = Math.min(...puzzle.words.filter(isPangram).map((word) => word.length));
  const pangram = candidates.find(({ word }) => isPangram(word) && word.length === pangramLength)!;

  const chosen = [pangram];
  for (const length of otherSlotLengths(pangramLength).toSorted((a, b) => b - a)) {
    const unchosen = candidates.filter((candidate) => !chosen.includes(candidate));
    const best = unchosen.toSorted((a, b) => compareForSlot(a, b, length, pangramLength))[0];
    if (best !== undefined) chosen.push(best);
  }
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
