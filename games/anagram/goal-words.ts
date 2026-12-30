import { fnv1a } from "../fnv1a";
import { GOAL_WORD_COUNT, MIN_WORD_LENGTH, type AnagramPuzzle } from "./puzzle";
import { isPangram } from "./scoring";

/** Endings that make one word from another: "races", "raced" and "racing" from "race", "opaquer" from "opaque". */
const INFLECTIONS: readonly { ending: string; stems: readonly string[] }[] = [
  { ending: "s", stems: [""] },
  { ending: "es", stems: [""] },
  { ending: "d", stems: [""] },
  { ending: "ed", stems: ["", "e"] },
  { ending: "ing", stems: ["", "e"] },
  { ending: "r", stems: [""] },
  { ending: "er", stems: [""] },
  { ending: "st", stems: [""] },
  { ending: "est", stems: [""] },
  { ending: "ly", stems: [""] },
];

/**
 * The puzzle's goal words: seven of its words with lengths spread from the shortest to the longest, as evenly as the
 * word list allows, including one pangram. Words that read as everyday words come first (not an inflection of another
 * word in the list, with fewer repeated letters), then a hash of the letters and the word, so the choice is a pure
 * function of the puzzle: published puzzles get goal words without being republished, and the server, the browser
 * and stats always agree. Sorted by length, then in that same order.
 */
export function goalWordsOf(puzzle: AnagramPuzzle): string[] {
  const listed = new Set(puzzle.words);
  const ranked = puzzle.words
    .map((word) => ({ word, preference: preferenceOf(word, listed, puzzle.letters.join("")) }))
    .toSorted((a, b) => comparePreference(a.preference, b.preference))
    .map(({ word }) => word);

  const chosen = new Set<string>();
  const slots = slotLengths(ranked);
  const pangram = ranked.find(isPangram);
  if (pangram !== undefined) {
    chosen.add(pangram);
    slots.splice(nearestSlot(slots, pangram.length), 1);
  }
  // The longest slots first, since long words are the scarcest.
  for (const length of slots.toSorted((a, b) => b - a)) {
    const word = closestUnchosen(ranked, chosen, length);
    if (word !== undefined) chosen.add(word);
  }
  return ranked.filter((word) => chosen.has(word)).toSorted((a, b) => a.length - b.length);
}

/** The length each goal word aims for: from the shortest word to the longest, evenly spaced. */
function slotLengths(words: readonly string[]): number[] {
  const lengths = words.map((word) => word.length);
  const shortest = Math.max(MIN_WORD_LENGTH, Math.min(...lengths));
  const longest = Math.max(...lengths);
  const step = (longest - shortest) / (GOAL_WORD_COUNT - 1);
  return Array.from({ length: GOAL_WORD_COUNT }, (_, index) => shortest + Math.round(index * step));
}

/** The slot whose length is closest to `length`, preferring the longer slot on a tie. */
function nearestSlot(slots: readonly number[], length: number): number {
  return slots.reduce(
    (best, slot, index) => (Math.abs(slot - length) <= Math.abs(slots[best]! - length) ? index : best),
    0,
  );
}

/** The most preferred word not chosen yet whose length is closest to `length`. */
function closestUnchosen(ranked: readonly string[], chosen: ReadonlySet<string>, length: number): string | undefined {
  let best: string | undefined;
  for (const word of ranked) {
    if (chosen.has(word)) continue;
    // `ranked` is in order of preference, so only a strictly closer length replaces the best so far.
    if (best === undefined || Math.abs(word.length - length) < Math.abs(best.length - length)) best = word;
  }
  return best;
}

type Preference = readonly [inflected: number, repeatedLetters: number, hash: number];

function preferenceOf(word: string, listed: ReadonlySet<string>, letters: string): Preference {
  return [
    isInflectionOfListedWord(word, listed) ? 1 : 0,
    word.length - new Set(word).size,
    fnv1a(`${letters}:${word}`),
  ];
}

function comparePreference(a: Preference, b: Preference): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function isInflectionOfListedWord(word: string, listed: ReadonlySet<string>): boolean {
  return INFLECTIONS.some(
    ({ ending, stems }) =>
      word.endsWith(ending) && stems.some((stem) => listed.has(word.slice(0, -ending.length) + stem)),
  );
}
