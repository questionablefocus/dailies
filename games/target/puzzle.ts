import { isIntBetween, isRecord } from "../parse";
import { isStepList, normaliseStep, playTry, type Step } from "./steps";

/** A published Target puzzle. Stored as JSON in `puzzles.definition`. */
export interface TargetPuzzle {
  /** The six starting numbers, in the order the player sees them. */
  readonly numbers: readonly number[];
  /** The number to make, from 101 to 999. */
  target: number;
  /** The fewest starting numbers that can make the target. */
  par: number;
  /** One way to make the target with `par` numbers. */
  readonly solution: readonly Step[];
}

/**
 * A Target puzzle as the browser gets it: no solution, since nothing there shows one and it would be a spoiler. Every
 * rule the browser uses takes this, so a full `TargetPuzzle` works with them too.
 */
export type PublicTargetPuzzle = Omit<TargetPuzzle, "solution">;

/** Leaves the solution out of what the browser gets. The validator and maker still read it from the stored definition. */
export function publicDefinition({ numbers, target, par }: TargetPuzzle): PublicTargetPuzzle {
  return { numbers, target, par };
}

export const NUMBER_COUNT = 6;
/** Every starting number is at most 100 and every target is at least 101, so at least two numbers are always needed. */
export const MIN_PAR = 2;
export const MIN_TARGET = 101;
export const MAX_TARGET = 999;
/** No starting number is above 100, so even the product of all six stays an exact whole number. */
export const MAX_STARTING_NUMBER = 100;

/**
 * Reads a stored or submitted definition, returning it only if it is a valid Target puzzle whose solution makes the
 * target in `par` numbers.
 */
export function parsePuzzle(definition: unknown): TargetPuzzle | undefined {
  if (!isRecord(definition)) return undefined;
  const { numbers, target, par, solution } = definition;
  if (!Array.isArray(numbers) || numbers.length !== NUMBER_COUNT || !numbers.every(isStartingNumber)) return undefined;
  if (!isIntBetween(target, MIN_TARGET, MAX_TARGET)) return undefined;
  if (!isIntBetween(par, MIN_PAR, NUMBER_COUNT)) return undefined;
  if (!isStepList(solution)) return undefined;
  const parsed: TargetPuzzle = { numbers: [...numbers], target, par, solution: solution.map(normaliseStep) };
  const played = playTry(parsed, parsed.solution);
  if (!played.accepted || !played.result.reachedTarget || played.result.numbersUsed !== par) return undefined;
  return parsed;
}

/**
 * What may never repeat across Target puzzles: the numbers largest first, then the target, such as
 * "100 8 7 5 3 2 803". That is how a line of the puzzle pool starts, so the pool's keys need no parsing.
 */
export function repeatKeyOf(puzzle: Pick<TargetPuzzle, "numbers" | "target">): string {
  const largestFirst = puzzle.numbers.toSorted((first, second) => second - first);
  return [...largestFirst, puzzle.target].join(" ");
}

function isStartingNumber(value: unknown): value is number {
  return isIntBetween(value, 1, MAX_STARTING_NUMBER);
}
