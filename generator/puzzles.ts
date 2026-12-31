import type { GameSlug } from "../games/catalog";
import { repeatKeyOf } from "../games/rules";
import { type CalendarDate, isCalendarDate } from "../server/shared/calendar-date";
import { createWordsmithMaker } from "./anagram/maker";
import type { DataFiles } from "./data-files";
import { createNumberCrossMaker } from "./number-cross/maker";
import type { PuzzleSeeder } from "./seeded-random";
import { createSudokuMaker } from "./sudoku/maker";
import { createSumStrikeMaker } from "./sum-strike/maker";
import { createTargetMaker } from "./target/maker";
import { createGuessworkMaker } from "./word-guess/maker";

/** A generated puzzle for one game on one date, ready to publish. */
export interface ScheduledPuzzle {
  game: GameSlug;
  date: CalendarDate;
  generatorVersion: string;
  definition: unknown;
}

/**
 * One game's generator and validator. A puzzle may not repeat an earlier one: callers pass the repeat keys already
 * used (the game's rules say what a puzzle's key is), and the date the puzzle is for, for games whose puzzles depend
 * on it (such as Sudoku's difficulty by weekday). Async, because a maker reads its data files the first time it needs
 * them.
 */
export interface PuzzleMaker {
  generatorVersion: string;
  generate(seed: string, usedKeys: ReadonlySet<string>, date: CalendarDate): Promise<unknown>;
  /** Everything wrong with a definition for the date. No problems means it can be published. */
  validate(definition: unknown, usedKeys: ReadonlySet<string>, date: CalendarDate): Promise<string[]>;
}

export type PuzzleMakers = Record<GameSlug, PuzzleMaker>;

/**
 * Every game's maker, each from its own `generator/<game>/maker.ts`, reading what it picks puzzles from out of the data
 * files. Creating them reads nothing: each reads its files the first time it generates or validates a puzzle.
 */
export function createPuzzleMakers(files: DataFiles): PuzzleMakers {
  return {
    "word-guess": createGuessworkMaker(files),
    anagram: createWordsmithMaker(files),
    target: createTargetMaker(files),
    "sum-strike": createSumStrikeMaker(files),
    sudoku: createSudokuMaker(files),
    "number-cross": createNumberCrossMaker(files),
  };
}

function rememberRepeatKey(game: GameSlug, definition: unknown, usedKeys: Set<string>) {
  const key = repeatKeyOf(game, definition);
  if (key !== undefined) usedKeys.add(key);
}

/** One date of a generated schedule: a valid puzzle, or the problems that keep it from being published. */
export type GeneratedPuzzle =
  | { status: "valid"; puzzle: ScheduledPuzzle }
  | { status: "invalid"; game: GameSlug; date: CalendarDate; problems: string[] };

/**
 * Generates one game's puzzle for a date and validates it against the repeat keys already used: a valid puzzle, ready
 * to publish, or the problems that keep it from being published.
 */
export async function generatePuzzle(
  maker: PuzzleMaker,
  seeder: PuzzleSeeder,
  game: GameSlug,
  date: CalendarDate,
  usedKeys: ReadonlySet<string>,
): Promise<GeneratedPuzzle> {
  const definition = await maker.generate(await seeder(game, date), usedKeys, date);
  const problems = await maker.validate(definition, usedKeys, date);
  if (problems.length > 0) return { status: "invalid", game, date, problems };
  return { status: "valid", puzzle: { game, date, generatorVersion: maker.generatorVersion, definition } };
}

/**
 * Generates a puzzle for each date in order and validates it against the repeat keys of every earlier puzzle of the
 * game, including the ones generated before it, so answers and letter sets never repeat.
 */
export async function generateSchedule(
  maker: PuzzleMaker,
  seeder: PuzzleSeeder,
  game: GameSlug,
  dates: readonly CalendarDate[],
  earlierKeys: ReadonlySet<string> = new Set(),
): Promise<GeneratedPuzzle[]> {
  const usedKeys = new Set(earlierKeys);
  const schedule: GeneratedPuzzle[] = [];
  for (const date of dates) {
    // oxlint-disable-next-line no-await-in-loop -- each puzzle must not repeat the ones before it
    const generated = await generatePuzzle(maker, seeder, game, date, usedKeys);
    if (generated.status === "valid") rememberRepeatKey(game, generated.puzzle.definition, usedKeys);
    schedule.push(generated);
  }
  return schedule;
}

/** The valid puzzles of a generated schedule, ready to publish. */
export function validPuzzlesOf(schedule: readonly GeneratedPuzzle[]): ScheduledPuzzle[] {
  return schedule.flatMap((generated) => (generated.status === "valid" ? [generated.puzzle] : []));
}

/**
 * Lists the problems in a schedule, in date order per game, such as a date that isn't one. Each puzzle is also checked
 * against the earlier puzzles of its game, so repeats are caught.
 */
export async function findScheduleProblems(
  makers: PuzzleMakers,
  puzzles: readonly ScheduledPuzzle[],
): Promise<string[]> {
  const usedKeysByGame = new Map<GameSlug, Set<string>>();
  const inDateOrder = [...puzzles];
  inDateOrder.sort((first, second) => first.date.localeCompare(second.date));
  const problems: string[] = [];
  for (const puzzle of inDateOrder) {
    const maker = makers[puzzle.game];
    if (!maker) {
      problems.push(`${puzzle.date} ${String(puzzle.game)}: unknown game`);
      continue;
    }
    // Some makers read the date (such as Sudoku's difficulty by weekday), and a file can hold any string.
    if (!isCalendarDate(puzzle.date)) {
      problems.push(`${String(puzzle.date)} ${puzzle.game}: not a date`);
      continue;
    }
    const usedKeys = usedKeysByGame.get(puzzle.game) ?? new Set<string>();
    usedKeysByGame.set(puzzle.game, usedKeys);
    // oxlint-disable-next-line no-await-in-loop -- each puzzle is checked against the ones before it
    const puzzleProblems = await maker.validate(puzzle.definition, usedKeys, puzzle.date);
    rememberRepeatKey(puzzle.game, puzzle.definition, usedKeys);
    problems.push(...puzzleProblems.map((problem) => `${puzzle.date} ${puzzle.game}: ${problem}`));
  }
  return problems;
}
