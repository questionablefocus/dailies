import { NUMBER_COUNT, repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { OPERATORS, type Step } from "../../games/target/steps";

/**
 * Playable Target puzzles, worked out ahead of time (`pnpm puzzles:build-target-pool`, see `build-pool.ts`) because
 * solving a deal takes longer than a publishing run may: publishing picks an unused entry, and checks it by replaying
 * its solution. This module is what the Worker needs: reading the pool, never building it.
 */
export interface TargetPool {
  /** Every puzzle's repeat key (numbers largest first, then the target), in pool order. */
  repeatKeys: readonly string[];
  /** The pool's puzzle with this repeat key, or undefined if it isn't in the pool. Throws if its line is malformed. */
  puzzleFor(repeatKey: string): TargetPuzzle | undefined;
}

/** The pool file's path under `data/`. */
export const TARGET_POOL_PATH = "target/pool.txt";

/**
 * The pool file, one puzzle per line: the six numbers largest first, the target, the par, then the solution's steps
 * as `left operator right` number ids, such as `100 8 7 5 3 2 803 3 0*1 6+4`. A line starts with its repeat key.
 */
export function formatTargetPool(puzzles: readonly TargetPuzzle[]): string {
  return puzzles.map(formatPoolLine).join("");
}

function formatPoolLine({ numbers, target, par, solution }: TargetPuzzle): string {
  const steps = solution.map(({ left, operator, right }) => `${left}${operator}${right}`);
  return `${[...numbers, target, par, ...steps].join(" ")}\n`;
}

/** The repeat key's fields: the six numbers and the target. */
const REPEAT_KEY_FIELDS = NUMBER_COUNT + 1;

/**
 * Reads the pool file cheaply enough for a publishing run: each line's repeat key is sliced off as written, and a line
 * is only parsed, strictly, when its puzzle is asked for. CI parses every line and checks keys don't repeat.
 */
export function readTargetPool(poolFile: string): TargetPool {
  const lines = poolFile.split("\n").filter((line) => line.length > 0);
  const repeatKeys = lines.map(repeatKeyOfLine);
  return {
    repeatKeys,
    // A publishing run looks up a puzzle or two, so a scan is cheaper than indexing every key up front.
    puzzleFor(repeatKey) {
      const line = lines[repeatKeys.indexOf(repeatKey)];
      return line === undefined ? undefined : parsePoolLine(line, repeatKey);
    },
  };
}

function repeatKeyOfLine(line: string): string {
  let end = -1;
  for (let field = 0; field < REPEAT_KEY_FIELDS; field++) {
    end = line.indexOf(" ", end + 1);
    if (end === -1) return line;
  }
  return line.slice(0, end);
}

function parsePoolLine(line: string, repeatKey: string): TargetPuzzle {
  const [numberFields, targetField, parField, ...stepFields] = splitPoolLine(line);
  const puzzle = {
    numbers: numberFields.map((field) => wholeNumberIn(field, line)),
    target: wholeNumberIn(targetField, line),
    par: wholeNumberIn(parField, line),
    solution: stepFields.map((field) => parseStep(field, line)),
  };
  if (puzzle.solution.length === 0) throw new Error(`The Target pool has a line with no solution: "${line}"`);
  if (repeatKeyOf(puzzle) !== repeatKey) {
    throw new Error(`The Target pool has a line whose numbers aren't largest first: "${line}"`);
  }
  return puzzle;
}

function splitPoolLine(line: string): [string[], string, string, ...string[]] {
  const fields = line.split(" ");
  if (fields.length < NUMBER_COUNT + 2) throw new Error(`The Target pool has a malformed line: "${line}"`);
  const [targetField, parField, ...stepFields] = fields.slice(NUMBER_COUNT);
  return [fields.slice(0, NUMBER_COUNT), targetField!, parField!, ...stepFields];
}

function wholeNumberIn(field: string, line: string): number {
  if (!/^\d+$/.test(field)) throw new Error(`The Target pool has a malformed line: "${line}"`);
  return Number(field);
}

const STEP_PATTERN = /^(\d+)([-+*/])(\d+)$/;

function parseStep(field: string, line: string): Step {
  const match = STEP_PATTERN.exec(field);
  const operator = OPERATORS.find((known) => known === match?.[2]);
  if (!match || !operator) throw new Error(`The Target pool has a malformed step "${field}" in "${line}"`);
  return { left: Number(match[1]), operator, right: Number(match[3]) };
}
