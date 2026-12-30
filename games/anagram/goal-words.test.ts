import { describe, expect, it } from "vitest";

import { goalWordsOf } from "./goal-words";
import { GOAL_WORD_COUNT } from "./puzzle";
import { isPangram } from "./scoring";
import { centralPuzzle, puzzleWith } from "./test-puzzles";

/** A puzzle from the pool: 67 words from 4 to 9 letters, with one pangram ("paperwork"). */
const paperworkPuzzle = puzzleWith(
  "aekoprw",
  (
    "appear area arrow awake aware awoke error keep keeper okra opera papa paper paperwork pare park parka peak pear " +
    "peek peep peer pepper perk poke poker poor poorer pope pore pork power powwow prepare prop proper properer prow " +
    "rake rare rarer rawer reap reaper reappear rear reek rework roar rook rope wake warp weak weaker wear week weep " +
    "weer were woke wore work worker wrap wrapper wreak"
  ).split(" "),
);

describe("Wordsmith goal words", () => {
  it("picks seven of the puzzle's words", () => {
    const goalWords = goalWordsOf(paperworkPuzzle);

    expect(goalWords).toHaveLength(GOAL_WORD_COUNT);
    expect(new Set(goalWords).size).toBe(GOAL_WORD_COUNT);
    expect(goalWords.every((word) => paperworkPuzzle.words.includes(word))).toBe(true);
  });

  it("spreads their lengths from the shortest word to the longest, sorted by length", () => {
    const lengths = goalWordsOf(paperworkPuzzle).map((word) => word.length);

    expect(lengths).toEqual([4, 5, 6, 7, 7, 8, 9]);
  });

  it("includes a pangram", () => {
    expect(goalWordsOf(paperworkPuzzle).some(isPangram)).toBe(true);
    expect(goalWordsOf(centralPuzzle)).toContain("central");
  });

  it("prefers words that aren't another word with an ending added", () => {
    const goalWords = goalWordsOf(paperworkPuzzle);

    expect(goalWords).toEqual(["pore", "opera", "rework", "wrapper", "prepare", "reappear", "paperwork"]);
    expect(goalWords).not.toContain("properer");
  });

  it("uses words of the nearest lengths when the list has too few of a length", () => {
    expect(goalWordsOf(centralPuzzle).map((word) => word.length)).toEqual([4, 4, 5, 5, 5, 6, 7]);
  });

  it("always picks the same words for the same puzzle, whatever order its words are listed in", () => {
    const reversed = { ...paperworkPuzzle, words: paperworkPuzzle.words.toReversed() };

    expect(goalWordsOf(reversed)).toEqual(goalWordsOf(paperworkPuzzle));
  });
});
