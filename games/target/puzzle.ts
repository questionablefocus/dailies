/** How two numbers combine: `+`, `-`, `*` and `/` in stored data, shown as + − × ÷. */
export type Operator = "+" | "-" | "*" | "/";

export const OPERATORS: readonly Operator[] = ["+", "-", "*", "/"];

/**
 * One step of a try: combine two numbers to make a new one. `left` and `right` are number ids: 0–5 are the puzzle's
 * starting numbers in order, and each step's result gets the next id (6 for the first step, 7 for the second, …).
 */
export interface Step {
  left: number;
  operator: Operator;
  right: number;
}

/** A published Target puzzle. Stored as JSON in `puzzles.definition`. */
export interface TargetPuzzle {
  /** The six starting numbers, in the order the player sees them. */
  numbers: number[];
  /** The number to make, from 101 to 999. */
  target: number;
  /** The fewest starting numbers that can make the target. */
  par: number;
  /** One way to make the target with `par` numbers. */
  solution: Step[];
}

export const NUMBER_COUNT = 6;
export const MIN_TARGET = 101;
export const MAX_TARGET = 999;

/** Reads a stored or submitted definition, returning it only if it has the shape of a Target puzzle. */
export function parsePuzzle(definition: unknown): TargetPuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { numbers, target, par, solution } = definition as Record<string, unknown>;
  if (!Array.isArray(numbers) || numbers.length !== NUMBER_COUNT || !numbers.every(isPositiveWholeNumber))
    return undefined;
  if (!isPositiveWholeNumber(target) || target < MIN_TARGET || target > MAX_TARGET) return undefined;
  if (!isPositiveWholeNumber(par) || par > NUMBER_COUNT) return undefined;
  if (!isStepList(solution) || solution.length === 0) return undefined;
  return { numbers, target, par, solution };
}

/** What may never repeat across Target puzzles: the sorted numbers plus the target, such as "2 3 5 7 8 100 → 803". */
export function repeatKeyOf(puzzle: TargetPuzzle): string {
  const sortedNumbers = puzzle.numbers.toSorted((first, second) => first - second);
  return `${sortedNumbers.join(" ")} → ${puzzle.target}`;
}

export function isStepList(value: unknown): value is Step[] {
  return Array.isArray(value) && value.every(isStepShaped);
}

function isStepShaped(value: unknown): value is Step {
  if (typeof value !== "object" || value === null) return false;
  const { left, operator, right } = value as Record<string, unknown>;
  return isNumberId(left) && isNumberId(right) && OPERATORS.includes(operator as Operator);
}

function isNumberId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPositiveWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
