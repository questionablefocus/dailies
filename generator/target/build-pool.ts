import { LARGE_NUMBERS, MAX_COPIES_OF_SMALL_NUMBER, SMALL_NUMBERS } from "../../games/target/deal";
import { NUMBER_COUNT, parsePuzzle, repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { between, createSeededRandom, drawFrom, type Random } from "../seeded-random";
import { solveAllTargets, solveTarget } from "./solver";
import { findPublishingProblems, MAX_PAR, MIN_PAR, SHAPE_PROBLEM } from "./validate";

/** Six years of daily puzzles. */
export const POOL_SIZE = 2200;

/** No deal of six numbers appears more than this many times (with different targets), so the pool stays varied. */
export const MAX_PUZZLES_PER_DEAL = 3;

/** The seed the pool is built from, so `pnpm puzzles:build-target-pool` always builds the same pool. */
const POOL_SEED = "target-pool:v1";

/**
 * Builds the pool, offline only (it runs the solver): deals six numbers at a time (0–4 large numbers, chosen evenly,
 * and small numbers from two of each 1–10), then picks a target at random among the ones the deal makes with par 3–5.
 * A deal already used for that target, or already in the pool `MAX_PUZZLES_PER_DEAL` times, is dealt again.
 */
export function buildTargetPool(
  size = POOL_SIZE,
  seed = POOL_SEED,
  maxAttempts = Math.max(size * 100, 10_000),
): TargetPuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: TargetPuzzle[] = [];
  const repeatKeys = new Set<string>();
  const puzzlesPerDeal = new Map<string, number>();
  let attempts = 0;
  while (puzzles.length < size) {
    if (attempts >= maxAttempts) {
      throw new Error(`Could only build ${puzzles.length} of ${size} Target puzzles after ${attempts} attempts`);
    }
    attempts += 1;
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
  const largeCount = between({ min: 0, max: LARGE_NUMBERS.length }, random);
  const smallDeck = SMALL_NUMBERS.flatMap((number) => Array<number>(MAX_COPIES_OF_SMALL_NUMBER).fill(number));
  const numbers = [
    ...drawFrom(LARGE_NUMBERS, largeCount, random),
    ...drawFrom(smallDeck, NUMBER_COUNT - largeCount, random),
  ];
  return numbers.toSorted((first, second) => second - first);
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
