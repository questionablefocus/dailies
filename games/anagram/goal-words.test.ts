import { describe, expect, it } from "vitest";

import { goalWordsOf } from "./goal-words";
import { GOLDEN_GOAL_WORDS } from "./goal-words.golden";
import { GOAL_WORD_COUNT } from "./puzzle";
import { centralPuzzle, puzzleWith } from "./test-puzzles";

/** A puzzle from the pool: 36 words from 4 to 9 letters, with one 7-letter pangram ("rainbow"). */
const rainbowPuzzle = puzzleWith(
  "abinorw",
  (
    "anon arbor aria arrow baboon banana bani barb barbarian barn baron boar bobbin boon boor born borrow brain bran " +
    "brawn brow brown inborn iron narrow noon onion rabbi rain rainbow ribbon roar robin warn warrior worn"
  ).split(" "),
);

describe("Wordsmith goal words", () => {
  it("picks seven of the puzzle's words", () => {
    const goalWords = goalWordsOf(rainbowPuzzle);

    expect(goalWords).toHaveLength(GOAL_WORD_COUNT);
    expect(new Set(goalWords).size).toBe(GOAL_WORD_COUNT);
    expect(goalWords.every((word) => rainbowPuzzle.words.includes(word))).toBe(true);
  });

  it("runs from 4 letters up to the shortest pangram, which is the longest goal word, sorted by length", () => {
    const goalWords = goalWordsOf(rainbowPuzzle);

    expect(goalWords).toEqual(["brow", "robin", "brain", "inborn", "ribbon", "rainbow", "warrior"]);
    expect(goalWords).not.toContain("barbarian");
  });

  it("takes a word that isn't another word plus an ending over one of the exact length", () => {
    // Its only 6-letter word is "trace" plus "r", so both 6-letter goals are other lengths.
    const puzzle = puzzleWith("acelnrt", [...centralPuzzle.words.filter((word) => word !== "rental"), "tracer"]);

    expect(goalWordsOf(puzzle)).not.toContain("tracer");
    expect(goalWordsOf(centralPuzzle).map((word) => word.length)).toEqual([4, 4, 5, 5, 5, 6, 7]);
  });

  it("always picks the same words for the same puzzle, whatever order its words are listed in", () => {
    const reversed = { ...rainbowPuzzle, words: rainbowPuzzle.words.toReversed() };

    expect(goalWordsOf(reversed)).toEqual(goalWordsOf(rainbowPuzzle));
  });

  it.each(GOLDEN_GOAL_WORDS.map(readGoldenLine))(
    "never changes the goal of a puzzle once published: $letters",
    ({ letters, words, goalWords }) => {
      expect(goalWordsOf(puzzleWith(letters, words))).toEqual(goalWords);
    },
  );
});

function readGoldenLine(line: string) {
  const [puzzle = "", goal = ""] = line.split(" | ");
  const [letters = "", ...words] = puzzle.split(" ");
  return { letters, words, goalWords: goal.split(" ") };
}
