import { LARGE_NUMBERS, MAX_COPIES_OF_SMALL_NUMBER, SMALL_NUMBERS } from "../../games/target/deal";
import { NUMBER_COUNT, parsePuzzle, repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import type { Operator, Step } from "../../games/target/steps";
import { createSeededRandom, type Random } from "../seeded-random";
import { solveAllTargets, solveTarget } from "./solver";
import { findPublishingProblems, MAX_PAR, MIN_PAR, SHAPE_PROBLEM } from "./validate";

/** Six years of daily puzzles. */
export const POOL_SIZE = 2200;

/** No deal of six numbers appears more than this many times (with different targets), so the pool stays varied. */
export const MAX_PUZZLES_PER_DEAL = 3;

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
 * 1–10), then picks a target at random among the ones the deal makes with par 3–5. A deal already used for that
 * target, or already in the pool `MAX_PUZZLES_PER_DEAL` times, is dealt again.
 */
export function buildTargetPool(size = POOL_SIZE, seed = POOL_SEED): TargetPuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: TargetPuzzle[] = [];
  const repeatKeys = new Set<string>();
  const puzzlesPerDeal = new Map<string, number>();
  while (puzzles.length < size) {
    const numbers = dealNumbers(random);
    const deal = numbers.join(" ");
    const timesDealt = puzzlesPerDeal.get(deal) ?? 0;
    if (timesDealt >= MAX_PUZZLES_PER_DEAL) continue;
    const puzzle = puzzleFromDeal(numbers, random);
    if (!puzzle || repeatKeys.has(repeatKeyOf(puzzle))) continue;
    repeatKeys.add(repeatKeyOf(puzzle));
    puzzlesPerDeal.set(deal, timesDealt + 1);
    puzzles.push(puzzle);
  }
  return puzzles;
}

/** Six numbers, largest first, as the player sees them. */
export function dealNumbers(random: Random): number[] {
  const largeCount = Math.floor(random() * (LARGE_NUMBERS.length + 1));
  const smallDeck = SMALL_NUMBERS.flatMap((number) => Array<number>(MAX_COPIES_OF_SMALL_NUMBER).fill(number));
  const numbers = [
    ...drawFrom(LARGE_NUMBERS, largeCount, random),
    ...drawFrom(smallDeck, NUMBER_COUNT - largeCount, random),
  ];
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

/**
 * Everything wrong with a pool puzzle: its shape, the publishing checks, and a par the solver can beat. Too costly for
 * the Worker, so it runs over every pool puzzle in CI.
 */
export function findPoolPuzzleProblems(definition: unknown): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const problems = findPublishingProblems(puzzle);
  const solved = solveTarget(puzzle.numbers, puzzle.target);
  if (!solved) problems.push("the solver can't make the target");
  else if (solved.par !== puzzle.par) problems.push(`par must be ${solved.par}, got ${puzzle.par}`);
  return problems;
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

/** Reads the pool file, parsing a puzzle's steps only when it's asked for. Throws on a malformed line or a repeat. */
export function readTargetPool(poolFile: string): TargetPool {
  const lines = poolFile
    .split("\n")
    .filter((line) => line.length > 0)
    .map(readPoolLine);
  const lineByRepeatKey = new Map(lines.map((line) => [repeatKeyOf(line), line]));
  if (lineByRepeatKey.size !== lines.length) throw new Error("The Target pool has the same numbers and target twice");
  return {
    repeatKeys: [...lineByRepeatKey.keys()],
    puzzleFor(repeatKey) {
      const line = lineByRepeatKey.get(repeatKey);
      return (
        line && {
          numbers: line.numbers,
          target: line.target,
          par: line.par,
          solution: line.steps.split(" ").map(parseStep),
        }
      );
    },
  };
}

interface PoolLine {
  numbers: number[];
  target: number;
  par: number;
  /** The solution's steps as written, such as "0*1 6+4", parsed when the puzzle is asked for. */
  steps: string;
}

const LEADING_FIELDS = NUMBER_COUNT + 2;

/** Splits off only the numbers, target and par, so reading the whole pool stays cheap for a publishing run. */
function readPoolLine(text: string): PoolLine {
  const leadingFields = text.split(" ", LEADING_FIELDS);
  const wholeNumbers = leadingFields.map((field) => {
    if (!/^\d+$/.test(field)) throw new Error(`The Target pool has a malformed line "${text}"`);
    return Number(field);
  });
  const steps = text.slice(leadingFields.join(" ").length + 1);
  if (leadingFields.length < LEADING_FIELDS || steps.length === 0) {
    throw new Error(`The Target pool has a line with no solution "${text}"`);
  }
  const [target, par] = wholeNumbers.slice(NUMBER_COUNT);
  return { numbers: wholeNumbers.slice(0, NUMBER_COUNT), target: target!, par: par!, steps };
}

const STEP_PATTERN = /^(\d+)([-+*/])(\d+)$/;

function parseStep(step: string): Step {
  const match = STEP_PATTERN.exec(step);
  if (!match) throw new Error(`The Target pool has a malformed step "${step}"`);
  return { left: Number(match[1]), operator: match[2] as Operator, right: Number(match[3]) };
}
