import { type Operator, repeatKeyOf, type Step, type TargetPuzzle } from "../../games/target/puzzle";
import { createSeededRandom, type Random } from "../seeded-random";
import { solveAllTargets } from "./solver";

/** Small numbers: 1 to 10, each at most twice in a deal. */
export const SMALL_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const MAX_COPIES_OF_SMALL_NUMBER = 2;
/** Large numbers: up to four of these, each at most once. */
export const LARGE_NUMBERS = [25, 50, 75, 100] as const;

/** How hard a pool puzzle may be: its par, the fewest numbers that make the target. */
export const MIN_PAR = 3;
export const MAX_PAR = 5;

/** Six years of daily puzzles. */
export const POOL_SIZE = 2200;

/** The seed the pool is built from, so `pnpm puzzles:build-target-pool` always builds the same pool. */
const POOL_SEED = "target-pool:v1";

/**
 * Playable Target puzzles, worked out ahead of time (`pnpm puzzles:build-target-pool`) because solving a deal takes
 * longer than a publishing run may: publishing picks an unused entry, and checks it by replaying its solution.
 */
export interface TargetPool {
  /** Every puzzle's repeat key (sorted numbers plus target), in pool order. */
  repeatKeys: readonly string[];
  /** The pool's puzzle with this repeat key, or undefined if it isn't in the pool. */
  puzzleFor(repeatKey: string): TargetPuzzle | undefined;
}

/**
 * Builds the pool: deals six numbers at a time (0–4 large numbers, chosen evenly, and small numbers from two of each
 * 1–10), then picks a target at random among the ones the deal makes with par 3–5. Deals already used for the same
 * target are skipped, so no two puzzles share a repeat key.
 */
export function buildTargetPool(size = POOL_SIZE, seed = POOL_SEED): TargetPuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: TargetPuzzle[] = [];
  const repeatKeys = new Set<string>();
  while (puzzles.length < size) {
    const puzzle = puzzleFromDeal(dealNumbers(random), random);
    if (!puzzle || repeatKeys.has(repeatKeyOf(puzzle))) continue;
    repeatKeys.add(repeatKeyOf(puzzle));
    puzzles.push(puzzle);
  }
  return puzzles;
}

/** Six numbers, largest first, as the player sees them. */
export function dealNumbers(random: Random): number[] {
  const largeCount = Math.floor(random() * (LARGE_NUMBERS.length + 1));
  const smallDeck = SMALL_NUMBERS.flatMap((number) => Array<number>(MAX_COPIES_OF_SMALL_NUMBER).fill(number));
  const numbers = [...drawFrom(LARGE_NUMBERS, largeCount, random), ...drawFrom(smallDeck, 6 - largeCount, random)];
  return numbers.toSorted((first, second) => second - first);
}

function drawFrom(deck: readonly number[], count: number, random: Random): number[] {
  const remaining = [...deck];
  return Array.from({ length: count }, () => remaining.splice(Math.floor(random() * remaining.length), 1)[0]!);
}

function puzzleFromDeal(numbers: number[], random: Random): TargetPuzzle | undefined {
  const playable = [...solveAllTargets(numbers).values()].filter(({ par }) => par >= MIN_PAR && par <= MAX_PAR);
  const picked = playable[Math.floor(random() * playable.length)];
  return picked && { numbers, target: picked.target, par: picked.par, solution: picked.solution };
}

/** Whether six numbers could have been dealt: small numbers 1–10 at most twice, large ones at most once. */
export function isDealable(numbers: readonly number[]): boolean {
  const copies = new Map<number, number>();
  for (const number of numbers) copies.set(number, (copies.get(number) ?? 0) + 1);
  return [...copies].every(([number, count]) => {
    if ((SMALL_NUMBERS as readonly number[]).includes(number)) return count <= MAX_COPIES_OF_SMALL_NUMBER;
    return (LARGE_NUMBERS as readonly number[]).includes(number) && count === 1;
  });
}

/**
 * The pool file, one puzzle per line: the six numbers, the target, the par, then the solution's steps as
 * `left operator right` number ids, such as `100 8 7 5 3 2 803 3 0*1 6+4`.
 */
export function formatTargetPool(puzzles: readonly TargetPuzzle[]): string {
  return puzzles.map(formatPoolLine).join("");
}

function formatPoolLine({ numbers, target, par, solution }: TargetPuzzle): string {
  const steps = solution.map(({ left, operator, right }) => `${left}${operator}${right}`);
  return `${[...numbers, target, par, ...steps].join(" ")}\n`;
}

/** Reads the pool file, parsing a puzzle only when it's asked for. */
export function readTargetPool(poolFile: string): TargetPool {
  const lines = poolFile.split("\n").filter((line) => line.length > 0);
  const repeatKeys = lines.map((line) => repeatKeyOfLine(line));
  const lineByRepeatKey = new Map(repeatKeys.map((repeatKey, index) => [repeatKey, lines[index]!]));
  return {
    repeatKeys,
    puzzleFor(repeatKey) {
      const line = lineByRepeatKey.get(repeatKey);
      return line === undefined ? undefined : parsePoolLine(line);
    },
  };
}

function repeatKeyOfLine(line: string): string {
  const [numbers, target] = splitPoolLine(line);
  return repeatKeyOf({ numbers, target, par: 0, solution: [] });
}

function parsePoolLine(line: string): TargetPuzzle {
  const [numbers, target, par, steps] = splitPoolLine(line);
  return { numbers, target, par, solution: steps.map((step) => parseStep(step, line)) };
}

function splitPoolLine(line: string): [number[], number, number, string[]] {
  const fields = line.split(" ");
  const [target, par] = fields.slice(6, 8).map(Number);
  return [fields.slice(0, 6).map(Number), target!, par!, fields.slice(8)];
}

const STEP_PATTERN = /^(\d+)([-+*/])(\d+)$/;

function parseStep(step: string, line: string): Step {
  const match = STEP_PATTERN.exec(step);
  if (!match) throw new Error(`The Target pool has a malformed step "${step}" in "${line}"`);
  return { left: Number(match[1]), operator: match[2] as Operator, right: Number(match[3]) };
}
