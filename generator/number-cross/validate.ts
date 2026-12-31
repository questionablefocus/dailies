import { parsePuzzle, repeatKeyOf, sizeOn } from "../../games/number-cross/puzzle";
import type { CalendarDate } from "../../server/shared/calendar-date";
import type { NumberCrossPool } from "./pool";

export const SHAPE_PROBLEM = "definition must be a Number Cross puzzle: a grid of true equations and its blanks";

export interface NumberCrossValidationContext {
  pool: NumberCrossPool;
  usedRepeatKeys: ReadonlySet<string>;
  date: CalendarDate;
}

/**
 * Lists everything wrong with a Number Cross puzzle definition for publishing on a date, cheaply enough for a
 * publishing run: its shape, the day's size (`sizeOn`), a puzzle not used before, and that it is in the pool, whose
 * every puzzle CI has proven has one solution found without guessing. A pool line spells out the whole puzzle, so being
 * in the pool means being its puzzle.
 */
export function validateNumberCrossPuzzleFromPool(
  definition: unknown,
  { pool, usedRepeatKeys, date }: NumberCrossValidationContext,
): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const problems: string[] = [];
  const daySize = sizeOn(date);
  if (puzzle.size !== daySize) problems.push(`${date} is for ${daySize} puzzles, not ${puzzle.size}`);
  const repeatKey = repeatKeyOf(puzzle);
  if (usedRepeatKeys.has(repeatKey)) problems.push("puzzle used before");
  if (!pool.repeatKeys.includes(repeatKey)) problems.push("puzzle isn't in the puzzle pool");
  return problems;
}
