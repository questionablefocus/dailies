import type { CalendarDate } from "../server/shared/calendar-date";
import { type DataFiles, loadOnce } from "./data-files";
import type { PuzzleMaker } from "./puzzles";
import { pickUnusedOrWarn, PoolExhaustedError } from "./seeded-random";

/**
 * A game's puzzles, worked out ahead of time and committed under `data/`, so publishing is a pick rather than a search.
 * Pools are read in the Worker, so reading one must stay cheap: keys up front, puzzles only when asked for.
 */
export interface PuzzlePool<Puzzle> {
  /** Every puzzle's repeat key, in pool order. */
  repeatKeys: readonly string[];
  /** Whether a puzzle with this repeat key is in the pool, without parsing its entry. */
  has(repeatKey: string): boolean;
  /** The pool's puzzle with this repeat key, or undefined if it isn't in the pool. Throws if its entry is malformed. */
  puzzleFor(repeatKey: string): Puzzle | undefined;
}

/** A line-oriented pool that also exposes raw lines for cheap validation without re-parsing. */
export interface LinePool<Puzzle> extends PuzzlePool<Puzzle> {
  /** The raw line for this repeat key, or undefined if it isn't in the pool. */
  lineFor(repeatKey: string): string | undefined;
}

export interface LinePoolFormat<Puzzle> {
  /** A line's repeat key, found without parsing the rest of the line. Omit when the whole line is the repeat key. */
  keyOfLine?(line: string): string;
  /** The puzzle on a line, parsed strictly; throws if the line is malformed. */
  parseLine(line: string, repeatKey: string): Puzzle;
}

/**
 * Reads a pool file with one puzzle per line: each line's key is taken up front, and a line is parsed only when its
 * puzzle is asked for. A publishing run looks up a puzzle or two, so a scan is cheaper than indexing every key.
 */
export function readLinePool<Puzzle>(
  poolFile: string,
  { keyOfLine, parseLine }: LinePoolFormat<Puzzle>,
): LinePool<Puzzle> {
  const lines = poolFile.split("\n").filter((line) => line.length > 0);
  const repeatKeys = keyOfLine ? lines.map(keyOfLine) : lines;
  const lineFor = (repeatKey: string) => lines[repeatKeys.indexOf(repeatKey)];
  return {
    repeatKeys,
    has: (repeatKey) => repeatKeys.includes(repeatKey),
    lineFor,
    puzzleFor(repeatKey) {
      const line = lineFor(repeatKey);
      return line === undefined ? undefined : parseLine(line, repeatKey);
    },
  };
}

/** A pool file of one puzzle per line, each written as its repeat key, for games whose key holds the whole puzzle. */
export function formatRepeatKeyPool<Puzzle>(
  puzzles: readonly Puzzle[],
  repeatKeyOf: (puzzle: Puzzle) => string,
): string {
  return puzzles.map((puzzle) => `${repeatKeyOf(puzzle)}\n`).join("");
}

/**
 * Reads a pool file written by `formatRepeatKeyPool`: each line is its own repeat key, so reading the pool is a split,
 * and a line is parsed (strictly, throwing if it isn't a puzzle's key) when its puzzle is asked for.
 */
export function readRepeatKeyPool<Puzzle>(
  poolFile: string,
  puzzleFromRepeatKey: (repeatKey: string) => Puzzle,
): PuzzlePool<Puzzle> {
  return readLinePool(poolFile, {
    parseLine: (_line, repeatKey) => puzzleFromRepeatKey(repeatKey),
  });
}

/**
 * Picks a puzzle the game hasn't used yet, at random from the puzzle's seed, among `repeatKeys` (by default the whole
 * pool). Throws `PoolExhaustedError` once those are used up, naming them (`name`, such as "Target" or "hard Sudoku").
 */
export function pickFromPool<Puzzle>(
  seed: string,
  pool: PuzzlePool<Puzzle>,
  usedRepeatKeys: ReadonlySet<string>,
  name: string,
  repeatKeys: readonly string[] = pool.repeatKeys,
): Puzzle {
  const repeatKey = pickUnusedOrWarn(seed, repeatKeys, usedRepeatKeys, name);
  const puzzle = repeatKey === undefined ? undefined : pool.puzzleFor(repeatKey);
  if (!puzzle) throw new PoolExhaustedError(`Every ${name} puzzle in the pool has been used`);
  return puzzle;
}

export interface PoolMakerOptions<Pool extends PuzzlePool<unknown>> {
  generatorVersion: string;
  /** Shown in the error once every puzzle has been used, such as "Target". */
  gameName: string;
  /** The pool file's path under `data/`. */
  poolPath: string;
  readPool(poolFile: string): Pool;
  /**
   * The repeat keys of the pool's puzzles that may be picked for a date, and what to call them in the error once
   * they're all used (such as "hard Sudoku"); by default the whole pool, called by the game's name.
   */
  choicesOn?(pool: Pool, date: CalendarDate): { repeatKeys: readonly string[]; name: string };
  /** Everything wrong with a definition for publishing on a date, checked against the pool. */
  validate(
    definition: unknown,
    context: { pool: Pool; usedRepeatKeys: ReadonlySet<string>; date: CalendarDate },
  ): string[];
}

/** A maker for a game whose puzzles come from a one-file pool: read the first time it's needed, then picked from. */
export function createPoolMaker<Pool extends PuzzlePool<unknown>>({
  generatorVersion,
  gameName,
  poolPath,
  readPool,
  choicesOn,
  validate,
}: PoolMakerOptions<Pool>): (files: DataFiles) => PuzzleMaker {
  return (files) => {
    const pool = loadOnce(async () => readPool(await files.read(poolPath)));
    return {
      generatorVersion,
      generate: async (seed, usedRepeatKeys, date) => {
        const loaded = await pool();
        const { repeatKeys, name } = choicesOn?.(loaded, date) ?? { repeatKeys: loaded.repeatKeys, name: gameName };
        return pickFromPool(seed, loaded, usedRepeatKeys, name, repeatKeys);
      },
      validate: async (definition, usedRepeatKeys, date) =>
        validate(definition, { pool: await pool(), usedRepeatKeys, date }),
    };
  };
}
