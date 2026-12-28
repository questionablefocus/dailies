import { beforeAll, describe, expect, it } from "vitest";

import type { AnagramPuzzle } from "../games/anagram/puzzle";
import type { WordGuessPuzzle } from "../games/word-guess/puzzle";
import { createPuzzleMakers, findScheduleProblems, generateSchedule, type ScheduledPuzzle } from "./puzzles";
import { loadWordLists } from "./words/word-lists";

let makers: ReturnType<typeof createPuzzleMakers>;

beforeAll(() => {
  makers = createPuzzleMakers(loadWordLists());
});

function generateYear(game: "word-guess" | "anagram", fromDate = "2027-01-01") {
  return generateSchedule(makers[game], game, fromDate, 365);
}

function validateWordGuess(definition: unknown, earlier: unknown[] = []): string[] {
  return makers["word-guess"].validate(definition, earlier);
}

function validateAnagram(definition: unknown, earlier: unknown[] = []): string[] {
  return makers.anagram.validate(definition, earlier);
}

function answersOf(schedule: ScheduledPuzzle[]): string[] {
  return schedule.map((puzzle) => (puzzle.definition as WordGuessPuzzle).answer);
}

function letterSetsOf(schedule: ScheduledPuzzle[]): string[] {
  return schedule.map((puzzle) => (puzzle.definition as AnagramPuzzle).letters.join(""));
}

describe.each(["word-guess", "anagram"] as const)("generating a year of %s puzzles", (game) => {
  it("produces one valid puzzle per day", () => {
    const schedule = generateYear(game);

    expect(schedule).toHaveLength(365);
    expect(schedule.at(-1)?.date).toBe("2027-12-31");
    expect(findScheduleProblems(makers, schedule)).toEqual([]);
  });

  it("produces the same puzzles for the same dates", () => {
    expect(generateYear(game)).toEqual(generateYear(game));
  });

  it("produces different puzzles on different dates", () => {
    const [today, tomorrow] = generateSchedule(makers[game], game, "2027-01-01", 2);
    expect(today?.definition).not.toEqual(tomorrow?.definition);
  });
});

describe("Guesswork generation", () => {
  it("never repeats an answer within a year", () => {
    const answers = answersOf(generateYear("word-guess"));
    expect(new Set(answers).size).toBe(answers.length);
  });

  it("never reuses the answer of an earlier puzzle", () => {
    const lastYear = generateYear("word-guess", "2026-01-01");
    const lastYearDefinitions = lastYear.map((puzzle) => puzzle.definition);
    const thisYear = generateSchedule(makers["word-guess"], "word-guess", "2027-01-01", 365, lastYearDefinitions);

    const lastYearAnswers = new Set(answersOf(lastYear));
    expect(answersOf(thisYear).filter((answer) => lastYearAnswers.has(answer))).toEqual([]);
  });
});

describe("Wordsmith generation", () => {
  it("never repeats a letter set within a year", () => {
    const letterSets = letterSetsOf(generateYear("anagram"));
    expect(new Set(letterSets).size).toBe(letterSets.length);
  });

  it("keeps every puzzle between 20 and 80 words with at least one pangram", () => {
    for (const puzzle of generateYear("anagram")) {
      const definition = puzzle.definition as AnagramPuzzle;
      expect(definition.words.length).toBeGreaterThanOrEqual(20);
      expect(definition.words.length).toBeLessThanOrEqual(80);
      expect(definition.pangrams.length).toBeGreaterThan(0);
    }
  });
});

describe("validating Guesswork puzzles", () => {
  const validate = validateWordGuess;

  it("accepts a common five-letter answer", () => {
    expect(validate({ answer: "crane" })).toEqual([]);
  });

  it("rejects an answer that isn't five lowercase letters", () => {
    expect(validate({ answer: "Crane" })).toEqual(['answer must be 5 lowercase letters a–z, got "Crane"']);
    expect(validate({ answer: "cranes" })).toHaveLength(1);
    expect(validate({})).toHaveLength(1);
  });

  it("rejects a word that isn't in the answer list", () => {
    expect(validate({ answer: "zzzzz" })).toEqual([
      'answer "zzzzz" is not in the answer list',
      'answer "zzzzz" is not in the valid-guess list',
    ]);
  });

  it("rejects an answer that has been used before", () => {
    expect(validate({ answer: "crane" }, [{ answer: "crane" }])).toEqual(['answer "crane" has been used before']);
  });

  it("catches a repeated answer in a schedule", () => {
    const schedule: ScheduledPuzzle[] = ["2027-01-01", "2027-01-02"].map((date) => ({
      game: "word-guess",
      date,
      generatorVersion: "test",
      definition: { answer: "crane" },
    }));
    expect(findScheduleProblems(makers, schedule)).toEqual([
      '2027-01-02 word-guess: answer "crane" has been used before',
    ]);
  });
});

describe("validating Wordsmith puzzles", () => {
  let puzzle: AnagramPuzzle;
  const validate = validateAnagram;
  const withWord = (word: string) => {
    const words = [...puzzle.words, word];
    words.sort();
    return { ...puzzle, words };
  };

  beforeAll(() => {
    puzzle = generateSchedule(makers.anagram, "anagram", "2027-01-01", 1)[0]?.definition as AnagramPuzzle;
  });

  it("accepts a generated puzzle", () => {
    expect(validate(puzzle)).toEqual([]);
  });

  it("catches a word missing from the word list", () => {
    const [missingWord = "", ...words] = puzzle.words;
    const problems = validate({ ...puzzle, words, maxScore: puzzle.maxScore - 1 });
    expect(problems).toContainEqual(`1 word missing from the word list: ${missingWord}`);
  });

  it("catches a word that isn't in the dictionary", () => {
    const fakeWord = puzzle.letters.slice(0, 4).join("").repeat(2);
    expect(validate(withWord(fakeWord))).toContainEqual(`1 word not in the dictionary: ${fakeWord}`);
  });

  it("catches a word that uses letters outside the puzzle", () => {
    const outsideLetter = "abcdefghijklmnopqrstuvwxyz".split("").find((letter) => !puzzle.letters.includes(letter));
    const word = `${outsideLetter}${puzzle.letters.slice(0, 3).join("")}`;
    expect(validate(withWord(word))).toContainEqual(`1 word using letters outside the puzzle: ${word}`);
  });

  it("catches a word shorter than four letters", () => {
    const word = puzzle.letters.slice(0, 3).join("");
    expect(validate(withWord(word))).toContainEqual(`1 word shorter than 4 letters: ${word}`);
  });

  it("catches a puzzle with no pangram", () => {
    const words = puzzle.words.filter((word) => !puzzle.pangrams.includes(word));
    expect(validate({ ...puzzle, words, pangrams: [] })).toContain("has no pangram");
  });

  it("catches a pangram list that doesn't match the words", () => {
    expect(validate({ ...puzzle, pangrams: [] })).toContainEqual(
      `pangrams must be exactly ${puzzle.pangrams.join(", ")}`,
    );
  });

  it("catches a wrong max score", () => {
    expect(validate({ ...puzzle, maxScore: puzzle.maxScore + 1 })).toEqual([
      `maxScore must be ${puzzle.maxScore}, got ${puzzle.maxScore + 1}`,
    ]);
  });

  it("catches bad letters", () => {
    expect(validate({ ...puzzle, letters: puzzle.letters.slice(1) })).toEqual(["must have 7 letters"]);
    const [first = "", ...others] = puzzle.letters;
    expect(validate({ ...puzzle, letters: [first, first, ...others.slice(1)] })).toEqual(["letters must be distinct"]);
    expect(validate({ ...puzzle, letters: [...others, first] })).toEqual(["letters must be sorted alphabetically"]);
    expect(validate({ ...puzzle, letters: puzzle.letters.map((l) => l.toUpperCase()) })).toContain(
      "letters must be single lowercase letters a–z",
    );
  });

  it("catches a letter set that has been used before", () => {
    expect(validate(puzzle, [puzzle])).toEqual([`letters "${puzzle.letters.join("")}" have been used before`]);
  });

  it("catches a puzzle with too few words to be playable", () => {
    const problems = validate({ ...puzzle, words: puzzle.words.slice(0, 5) });
    expect(problems).toContain("has 5 words, outside 20–80");
  });

  it("rejects a definition with the wrong shape", () => {
    expect(validate({ letters: "abcdefg" })).toHaveLength(1);
  });
});
