import { beforeAll, describe, expect, it } from "vitest";

import { type AnagramPuzzle, parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { repeatKeyOf } from "../games/rules";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";
import { addDays, datesBetween } from "../server/shared/calendar-date";
import { diskDataFiles } from "./node/load-word-lists";
import {
  createPuzzleMakers,
  findScheduleProblems,
  generateSchedule,
  type PuzzleMakers,
  type ScheduledPuzzle,
  validPuzzlesOf,
} from "./puzzles";
import { createPuzzleSeeder, type PuzzleSeeder } from "./seeded-random";

let makers: PuzzleMakers;
let testSeeder: PuzzleSeeder;

beforeAll(async () => {
  makers = createPuzzleMakers(diskDataFiles);
  testSeeder = await createPuzzleSeeder("test-seed-secret");
});

/** Generates `days` puzzles from `fromDate`, expecting every one of them to be valid. */
async function generateDays(
  game: GameSlug,
  fromDate: string,
  days: number,
  { seeder = testSeeder, earlier = [] as unknown[] } = {},
): Promise<ScheduledPuzzle[]> {
  const dates = datesBetween(fromDate, addDays(fromDate, days - 1));
  const schedule = await generateSchedule(makers[game], seeder, game, dates, repeatKeysOf(game, earlier));
  expect(schedule.filter((generated) => generated.status === "invalid")).toEqual([]);
  return validPuzzlesOf(schedule);
}

function generateYear(game: GameSlug, fromDate = "2027-01-01") {
  return generateDays(game, fromDate, 365);
}

function repeatKeysOf(game: GameSlug, definitions: readonly unknown[]): Set<string> {
  return new Set(definitions.flatMap((definition) => repeatKeyOf(game, definition) ?? []));
}

function validate(game: GameSlug, definition: unknown, earlier: unknown[] = []): Promise<string[]> {
  return makers[game].validate(definition, repeatKeysOf(game, earlier), "2027-01-01");
}

function answersOf(schedule: ScheduledPuzzle[]): string[] {
  return schedule.flatMap((puzzle) => parseWordGuessPuzzle(puzzle.definition)?.answer ?? []);
}

function letterSetsOf(schedule: ScheduledPuzzle[]): string[] {
  return schedule.flatMap((puzzle) => parseAnagramPuzzle(puzzle.definition)?.letters.join("") ?? []);
}

describe.each(["word-guess", "anagram"] as const)("generating a year of %s puzzles", (game) => {
  it("produces one valid puzzle per day", async () => {
    const schedule = await generateYear(game);

    expect(schedule).toHaveLength(365);
    expect(schedule.at(-1)?.date).toBe("2027-12-31");
    expect(await findScheduleProblems(makers, schedule)).toEqual([]);
  });

  it("produces the same puzzles for the same dates", async () => {
    expect(await generateYear(game)).toEqual(await generateYear(game));
  });

  it("produces different puzzles on different dates", async () => {
    const [today, tomorrow] = await generateDays(game, "2027-01-01", 2);
    expect(today?.definition).not.toEqual(tomorrow?.definition);
  });

  it("produces different puzzles with a different seed secret, so the source alone doesn't reveal them", async () => {
    const otherSeeder = await createPuzzleSeeder("another-secret");

    const withTestSecret = await generateDays(game, "2027-01-01", 5);
    const withOtherSecret = await generateDays(game, "2027-01-01", 5, { seeder: otherSeeder });

    expect(withOtherSecret.map((puzzle) => puzzle.definition)).not.toEqual(
      withTestSecret.map((puzzle) => puzzle.definition),
    );
  });
});

describe("the seed secret", () => {
  it("is required to seed puzzles", async () => {
    await expect(createPuzzleSeeder("")).rejects.toThrow("PUZZLE_SEED_SECRET is not set");
  });
});

describe("Guesswork generation", () => {
  it("never repeats an answer within a year", async () => {
    const answers = answersOf(await generateYear("word-guess"));
    expect(new Set(answers).size).toBe(answers.length);
  });

  it("never reuses the answer of an earlier puzzle", async () => {
    const lastYear = await generateYear("word-guess", "2026-01-01");
    const lastYearDefinitions = lastYear.map((puzzle) => puzzle.definition);
    const thisYear = await generateDays("word-guess", "2027-01-01", 365, { earlier: lastYearDefinitions });

    const lastYearAnswers = new Set(answersOf(lastYear));
    expect(answersOf(thisYear).filter((answer) => lastYearAnswers.has(answer))).toEqual([]);
  });
});

describe("Wordsmith generation", () => {
  it("never repeats a letter set within a year", async () => {
    const letterSets = letterSetsOf(await generateYear("anagram"));
    expect(new Set(letterSets).size).toBe(letterSets.length);
  });

  it("keeps every puzzle between 20 and 80 words with at least one pangram", async () => {
    for (const puzzle of await generateYear("anagram")) {
      const definition = puzzle.definition as AnagramPuzzle;
      expect(definition.words.length).toBeGreaterThanOrEqual(20);
      expect(definition.words.length).toBeLessThanOrEqual(80);
      expect(definition.pangrams.length).toBeGreaterThan(0);
    }
  });

  it("stores seven goal words in each puzzle, at least 4 letters and mostly short, with at most one of 7 or more", async () => {
    for (const puzzle of await generateYear("anagram")) {
      const { goalWords = [], words, pangrams } = puzzle.definition as AnagramPuzzle;
      const lengths = goalWords.map((word) => word.length);
      expect(new Set(goalWords).size).toBe(7);
      expect(goalWords.every((word) => words.includes(word) && !pangrams.includes(word))).toBe(true);
      expect(Math.min(...lengths)).toBe(4);
      expect(lengths.filter((length) => length <= 5).length).toBeGreaterThanOrEqual(4);
      expect(lengths.filter((length) => length >= 7).length).toBeLessThanOrEqual(1);
    }
  });
});

function validateWordGuess(definition: unknown, earlier: unknown[] = []): Promise<string[]> {
  return validate("word-guess", definition, earlier);
}

function validateAnagram(definition: unknown, earlier: unknown[] = []): Promise<string[]> {
  return validate("anagram", definition, earlier);
}

describe("validating Guesswork puzzles", () => {
  it("accepts a common five-letter answer", async () => {
    expect(await validateWordGuess({ answer: "crane" })).toEqual([]);
  });

  it("rejects an answer that isn't five lowercase letters", async () => {
    expect(await validateWordGuess({ answer: "Crane" })).toEqual([
      'answer must be 5 lowercase letters a–z, got "Crane"',
    ]);
    expect(await validateWordGuess({ answer: "cranes" })).toHaveLength(1);
    expect(await validateWordGuess({})).toHaveLength(1);
  });

  it("rejects a word that isn't in the answer list", async () => {
    expect(await validateWordGuess({ answer: "zzzzz" })).toEqual(['answer "zzzzz" is not in the answer list']);
  });

  it("rejects an answer that has been used before", async () => {
    expect(await validateWordGuess({ answer: "crane" }, [{ answer: "crane" }])).toEqual([
      'answer "crane" has been used before',
    ]);
  });

  it("catches a repeated answer in a schedule", async () => {
    const schedule: ScheduledPuzzle[] = ["2027-01-01", "2027-01-02"].map((date) => ({
      game: "word-guess",
      date,
      generatorVersion: "test",
      definition: { answer: "crane" },
    }));
    expect(await findScheduleProblems(makers, schedule)).toEqual([
      '2027-01-02 word-guess: answer "crane" has been used before',
    ]);
  });

  it("reports a date that isn't one as a problem, even for a game whose puzzles depend on the date", async () => {
    const [puzzle] = await generateDays("sudoku", "2027-01-01", 1);
    const schedule: ScheduledPuzzle[] = [
      { ...puzzle!, date: "2027-02-30" },
      { ...puzzle!, date: "tomorrow" },
    ];

    expect(await findScheduleProblems(makers, schedule)).toEqual([
      "2027-02-30 sudoku: not a date",
      "tomorrow sudoku: not a date",
    ]);
  });
});

describe("validating Wordsmith puzzles for publishing", () => {
  let puzzle: AnagramPuzzle;

  beforeAll(async () => {
    puzzle = parseAnagramPuzzle((await generateDays("anagram", "2027-01-01", 1))[0]?.definition)!;
  });

  it("accepts a generated puzzle, which is a puzzle from the pool", async () => {
    expect(await validateAnagram(puzzle)).toEqual([]);
  });

  it("rejects a puzzle without goal words", async () => {
    const { goalWords: _, ...withoutGoalWords } = puzzle;
    expect(await validateAnagram(withoutGoalWords)).toHaveLength(1);
  });

  it("rejects goal words other than the ones the generator chooses", async () => {
    const goalWords = puzzle.words.slice(0, 7);
    expect(await validateAnagram({ ...puzzle, goalWords })).toEqual([
      `goal words must be ${puzzle.goalWords?.join(", ")}`,
    ]);
    expect(await validateAnagram({ ...puzzle, goalWords: "race" })).toHaveLength(1);
  });

  it("rejects a letter set that isn't in the pool", async () => {
    expect(await validateAnagram({ ...puzzle, letters: ["q", "u", "v", "w", "x", "y", "z"] })).toEqual([
      'letters "quvwxyz" aren\'t in the puzzle pool',
    ]);
  });

  it("rejects a puzzle whose words, pangrams or max score differ from the pool's", async () => {
    const expected = [`must be the pool's puzzle for "${puzzle.letters.join("")}"`];
    expect(await validateAnagram({ ...puzzle, words: puzzle.words.slice(1) })).toEqual(expected);
    expect(await validateAnagram({ ...puzzle, pangrams: [] })).toEqual(expected);
    expect(await validateAnagram({ ...puzzle, maxScore: puzzle.maxScore + 1 })).toEqual(expected);
  });

  it("catches bad letters", async () => {
    expect(await validateAnagram({ ...puzzle, letters: puzzle.letters.slice(1) })).toEqual(["must have 7 letters"]);
    const [first = "", ...others] = puzzle.letters;
    expect(await validateAnagram({ ...puzzle, letters: [first, first, ...others.slice(1)] })).toEqual([
      "letters must be distinct",
    ]);
    expect(await validateAnagram({ ...puzzle, letters: [...others, first] })).toEqual([
      "letters must be sorted alphabetically",
    ]);
  });

  it("catches a letter set that has been used before", async () => {
    expect(await validateAnagram(puzzle, [puzzle])).toEqual([
      `letters "${puzzle.letters.join("")}" have been used before`,
    ]);
  });

  it("rejects a definition with the wrong shape", async () => {
    expect(await validateAnagram({ letters: "abcdefg" })).toHaveLength(1);
  });
});
