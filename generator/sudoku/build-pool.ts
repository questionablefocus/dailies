import { CELL_COUNT, type Difficulty, DIFFICULTIES, parsePuzzle, type SudokuPuzzle } from "../../games/sudoku/puzzle";
import { createSeededRandom, type Random } from "../seeded-random";
import { BOXES } from "./candidates";
import { countSolutions } from "./count-solutions";
import { type Grade, type HumanSolve, solveLikeAPlayer } from "./grade";
import { SHAPE_PROBLEM } from "./validate";

/**
 * How many times the solver must get stuck on singles and need a technique of the puzzle's own grade (see
 * `stuckPointsByGrade`), so each tier sits firmly inside its range (the user's decision): a medium puzzle needs pairs
 * or pointing at least 3 times, a hard one hard techniques at least twice. Expert needs no more than its grade does.
 */
export const MIN_STUCK_POINTS: Readonly<Record<Difficulty, number>> = { medium: 3, hard: 2, expert: 1 };

/** Six years of daily puzzles: medium on two days a week, hard on three and expert on two. */
export const POOL_SIZES: Readonly<Record<Difficulty, number>> = { medium: 626, hard: 939, expert: 626 };

/** The seed the pool is built from, so `pnpm puzzles:build-sudoku-pool` always builds the same pool. */
export const POOL_SEED = "sudoku-pool:v1";

/** Givens are only taken away until this many are gone before the builder starts grading: easier puzzles never fit. */
const REMOVALS_BEFORE_GRADING = 40;

/**
 * Builds puzzles for the pool, offline only (it runs both solvers). Each comes from its own random solution, never from
 * another puzzle: givens are taken away one at a time in random order, keeping the solution unique, until the puzzle
 * fits the difficulty it is being made for (see `findPoolPuzzleProblems`), or gets too hard for it. Difficulties take
 * turns, skipping those already full.
 */
export function buildSudokuPool(sizes: Readonly<Record<Difficulty, number>>, seed: string): SudokuPuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: SudokuPuzzle[] = [];
  const counts: Record<Difficulty, number> = { medium: 0, hard: 0, expert: 0 };
  const givensSeen = new Set<string>();
  for (let turn = 0; DIFFICULTIES.some((difficulty) => counts[difficulty] < sizes[difficulty]); turn++) {
    const difficulty = DIFFICULTIES[turn % DIFFICULTIES.length]!;
    if (counts[difficulty] >= sizes[difficulty]) continue;
    const puzzle = digFor(difficulty, randomSolution(random), random);
    if (!puzzle || givensSeen.has(puzzle.givens) || findPoolPuzzleProblems(puzzle).length > 0) continue;
    givensSeen.add(puzzle.givens);
    counts[difficulty] += 1;
    puzzles.push(puzzle);
  }
  return puzzles;
}

/** A random complete grid: three boxes on the diagonal filled at random, the rest solved, then the digits relabelled. */
function randomSolution(random: Random): string {
  const cells = Array<string>(CELL_COUNT).fill("0");
  for (const box of [BOXES[0]!, BOXES[4]!, BOXES[8]!]) {
    const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
    box.forEach((cell, index) => (cells[cell] = String(digits[index])));
  }
  const relabel = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  return [...countSolutions(cells.join(""), 1).first!].map((digit) => relabel[Number(digit) - 1]).join("");
}

/** Takes givens away from the solution until the puzzle fits the difficulty, or undefined once it gets too hard. */
function digFor(difficulty: Difficulty, solution: string, random: Random): SudokuPuzzle | undefined {
  const cells = [...solution];
  let removed = 0;
  for (const cell of shuffled([...cells.keys()], random)) {
    const given = cells[cell]!;
    cells[cell] = "0";
    if (countSolutions(cells.join("")).count !== 1) {
      cells[cell] = given;
      continue;
    }
    removed += 1;
    if (removed < REMOVALS_BEFORE_GRADING) continue;
    const solve = solveLikeAPlayer(cells.join(""));
    const grade = gradeOf(solve);
    if (grade === undefined || GRADES.indexOf(grade) > GRADES.indexOf(difficulty)) return undefined;
    if (grade === difficulty && solve.stuckPointsByGrade[difficulty] >= MIN_STUCK_POINTS[difficulty]) {
      return { givens: cells.join(""), solution, difficulty };
    }
  }
  return undefined;
}

const GRADES: readonly Grade[] = ["easy", ...DIFFICULTIES];

function gradeOf(solve: HumanSolve): Grade | undefined {
  return solve.solution === undefined ? undefined : solve.hardest?.grade;
}

function shuffled<T>(items: T[], random: Random): T[] {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [items[index], items[other]] = [items[other]!, items[index]!];
  }
  return items;
}

/**
 * What makes a puzzle unfit for the pool: its shape, nothing to fill in, a solution that isn't the only one (proven by
 * the exhaustive search), or a grade from the human-technique solver that isn't its difficulty, or that needs its
 * grade's techniques fewer than `MIN_STUCK_POINTS` times. The builder keeps only puzzles with no problems, and CI runs
 * this over every pool puzzle.
 */
export function findPoolPuzzleProblems(definition: unknown): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  if (!puzzle.givens.includes("0")) return ["every cell is a given"];
  const { count, first } = countSolutions(puzzle.givens);
  if (count !== 1) return [`has ${count === 0 ? "no" : "more than one"} solution`];
  if (first !== puzzle.solution) return ["solution isn't the puzzle's one solution"];
  const solve = solveLikeAPlayer(puzzle.givens);
  const grade = gradeOf(solve);
  if (grade !== puzzle.difficulty)
    return [`graded ${grade ?? "beyond the solver's techniques"}, not ${puzzle.difficulty}`];
  const stuckPoints = solve.stuckPointsByGrade[puzzle.difficulty];
  if (stuckPoints < MIN_STUCK_POINTS[puzzle.difficulty]) {
    const times = stuckPoints === 1 ? "once" : `${stuckPoints} times`;
    return [
      `needs ${puzzle.difficulty} techniques ${times}, not at least ${MIN_STUCK_POINTS[puzzle.difficulty]} times`,
    ];
  }
  return [];
}
