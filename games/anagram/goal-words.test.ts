import { describe, expect, it } from "vitest";

import { chooseGoalWords, type GoalWordExclusions, goalWordsOf } from "./goal-words";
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

/** No word held back from being a goal word, and no spellings paired. */
const NONE: GoalWordExclusions = { neverGoalWords: new Set(), britishSpellings: new Map() };

describe("goal words for a new puzzle", () => {
  it("picks seven of the puzzle's words, sorted by length", () => {
    const goalWords = chooseGoalWords(rainbowPuzzle, NONE);

    expect(goalWords).toHaveLength(GOAL_WORD_COUNT);
    expect(new Set(goalWords).size).toBe(GOAL_WORD_COUNT);
    expect(goalWords.every((word) => rainbowPuzzle.words.includes(word))).toBe(true);
    expect(goalWords.map((word) => word.length)).toEqual(goalWords.map((word) => word.length).toSorted());
  });

  it("leans towards 4-letter words: four of 4 letters, one of 5, one of 6 and one of 7, without the pangram", () => {
    const goalWords = chooseGoalWords(rainbowPuzzle, NONE);

    expect(goalWords.map((word) => word.length)).toEqual([4, 4, 4, 4, 5, 6, 7]);
    expect(goalWords).not.toContain("rainbow");
  });

  it("takes the closest length left when a length runs out, so lengths can repeat", () => {
    // Two 4-letter words, so two of the 4-letter goals are 5-letter words, the 5-letter goal takes the last one, and with
    // no 7-letter word but the pangram, the 7-letter goal takes the second 6-letter word.
    const puzzle = puzzleWith("acelnrt", ["central", "crane", "lace", "lancer", "race", "react", "rental", "trace"]);

    expect(chooseGoalWords(puzzle, NONE).map((word) => word.length)).toEqual([4, 4, 5, 5, 5, 6, 6]);
  });

  it("leaves out the pangram unless there's nothing else", () => {
    expect(chooseGoalWords(centralPuzzle, NONE)).not.toContain("central");

    const sevenWords = puzzleWith("acelnrt", ["acre", "care", "central", "crane", "react", "rental", "trace"]);
    expect(chooseGoalWords(sevenWords, NONE)).toContain("central");
  });

  it("takes a word that isn't another word plus an ending over one that is, within a length", () => {
    // "racer" is "race" plus "r"; "crane" and "react" aren't. Two goals take a 5-letter word: the 5-letter goal, and the
    // 7-letter goal once the one 6-letter word is taken, as the only 7-letter word is the pangram.
    const puzzle = puzzleWith("acelnrt", [
      "acre",
      "care",
      "central",
      "crane",
      "lace",
      "race",
      "racer",
      "react",
      "rental",
    ]);

    expect(chooseGoalWords(puzzle, NONE)).not.toContain("racer");
    expect(chooseGoalWords(puzzle, NONE).map((word) => word.length)).toEqual([4, 4, 4, 4, 5, 5, 6]);
  });

  it("never picks a word held back from being a goal word, and takes the next choice instead", () => {
    const usual = chooseGoalWords(rainbowPuzzle, NONE);
    const heldBack = new Set([usual[0]!, usual[2]!]);

    const goalWords = chooseGoalWords(rainbowPuzzle, { ...NONE, neverGoalWords: heldBack });

    expect(goalWords.filter((word) => heldBack.has(word))).toEqual([]);
    expect(goalWords).toHaveLength(GOAL_WORD_COUNT);
    expect(goalWords.map((word) => word.length)).toEqual([4, 4, 4, 4, 5, 6, 7]);
    expect(goalWords.filter((word) => !usual.includes(word))).toHaveLength(2);
  });

  it("always picks the same words for the same puzzle, whatever order its words are listed in", () => {
    const reversed = { ...rainbowPuzzle, words: rainbowPuzzle.words.toReversed() };

    expect(chooseGoalWords(reversed, NONE)).toEqual(chooseGoalWords(rainbowPuzzle, NONE));
  });

  describe("a word with two spellings", () => {
    // "color" is the puzzle's only 5-letter word.
    const puzzle = puzzleWith(
      "celorsu",
      "color colour colours core course cure euro lose lure rose rule sole sore sour user".split(" "),
    );
    const colorToColour: GoalWordExclusions = { ...NONE, britishSpellings: new Map([["color", "colour"]]) };

    it("can take its American spelling when no British spelling is paired with it", () => {
      expect(chooseGoalWords(puzzle, NONE)).toContain("color");
    });

    it("never takes the American spelling while the puzzle lists the British one", () => {
      const goalWords = chooseGoalWords(puzzle, colorToColour);

      expect(goalWords).toHaveLength(GOAL_WORD_COUNT);
      expect(goalWords).not.toContain("color");
    });

    it("can take the American spelling again when the British one is never a goal word", () => {
      expect(chooseGoalWords(puzzle, { ...colorToColour, neverGoalWords: new Set(["colour"]) })).toContain("color");
    });
  });
});

describe("a puzzle's goal words", () => {
  it("are the ones stored in its definition", () => {
    const goalWords = ["anon", "arbor", "aria", "arrow", "baboon", "banana", "bani"];

    expect(goalWordsOf({ ...rainbowPuzzle, goalWords })).toEqual(goalWords);
  });
});

describe("goal words of a puzzle published before goal words were stored", () => {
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
