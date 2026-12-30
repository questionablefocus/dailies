import type { Difficulty } from "../../games/sudoku/puzzle";
import { type CandidateGrid, candidateGridOf, digitsString, eliminate, isBroken, isFull, place } from "./candidates";
import {
  boxLineReduction,
  hiddenPair,
  hiddenSingle,
  hiddenTriple,
  nakedPair,
  nakedSingle,
  nakedTriple,
  pointing,
  simpleColouring,
  swordfish,
  type FindStep,
  type Step,
  xWing,
  xyWing,
} from "./techniques";

/**
 * How hard a puzzle is to solve. `easy` is a puzzle singles alone solve: too easy to publish (the user's decision), so
 * the pool leaves it out; every published puzzle is medium, hard or expert.
 */
export type Grade = "easy" | Difficulty;

export interface Technique {
  name: string;
  /** The grade of a puzzle that needs it and nothing harder. */
  grade: Grade;
  find: FindStep;
}

/**
 * Every technique the solver knows, simplest first, with the grade of a puzzle that needs it (PLAN §1.2 "Sudoku
 * rules"). Singles are `easy`: a puzzle they alone solve is too easy, so a medium one needs a pair or pointing.
 */
export const TECHNIQUES: readonly Technique[] = [
  { name: "naked single", grade: "easy", find: nakedSingle },
  { name: "hidden single", grade: "easy", find: hiddenSingle },
  { name: "naked pair", grade: "medium", find: nakedPair },
  { name: "hidden pair", grade: "medium", find: hiddenPair },
  { name: "pointing", grade: "medium", find: pointing },
  { name: "naked triple", grade: "hard", find: nakedTriple },
  { name: "hidden triple", grade: "hard", find: hiddenTriple },
  { name: "box/line reduction", grade: "hard", find: boxLineReduction },
  { name: "X-wing", grade: "hard", find: xWing },
  { name: "swordfish", grade: "expert", find: swordfish },
  { name: "XY-wing", grade: "expert", find: xyWing },
  { name: "simple colouring", grade: "expert", find: simpleColouring },
];

export interface HumanSolve {
  /** The 81 digits, if the techniques solve the grid. */
  solution: string | undefined;
  /** The hardest technique used (by its place in `TECHNIQUES`), or undefined if nothing needed solving. */
  hardest: Technique | undefined;
  /** How many steps each technique made, by name; techniques that made none are left out. */
  stepsByTechnique: Readonly<Record<string, number>>;
  /** How many steps techniques of each grade made, so the pool can ask for several steps at a puzzle's grade. */
  stepsByGrade: Readonly<Record<Grade, number>>;
}

/**
 * Solves 81 givens (0 = empty) the way a player with pencil marks would: always the simplest technique that makes a
 * step, never guessing or backtracking. Stops unsolved when no technique makes a step, or if the givens clash.
 */
export function solveLikeAPlayer(givens: string, techniques: readonly Technique[] = TECHNIQUES): HumanSolve {
  const grid = candidateGridOf(givens);
  const stepsByTechnique: Record<string, number> = {};
  const stepsByGrade: Record<Grade, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  if (!grid) return { solution: undefined, hardest: undefined, stepsByTechnique, stepsByGrade };
  let hardestIndex = -1;
  let stuck = false;
  while (!stuck && !isFull(grid) && !isBroken(grid)) {
    const found = firstStep(grid, techniques);
    if (found) {
      applyStep(grid, found.step);
      hardestIndex = Math.max(hardestIndex, found.index);
      const { name, grade } = techniques[found.index]!;
      stepsByTechnique[name] = (stepsByTechnique[name] ?? 0) + 1;
      stepsByGrade[grade] += 1;
    } else {
      stuck = true;
    }
  }
  return {
    solution: isFull(grid) ? digitsString(grid) : undefined,
    hardest: techniques[hardestIndex],
    stepsByTechnique,
    stepsByGrade,
  };
}

/** The simplest technique's step, and that technique's place in the list. */
function firstStep(grid: CandidateGrid, techniques: readonly Technique[]): { step: Step; index: number } | undefined {
  for (const [index, technique] of techniques.entries()) {
    const step = technique.find(grid);
    if (step) return { step, index };
  }
  return undefined;
}

function applyStep(grid: CandidateGrid, step: Step) {
  if (step.kind === "place") place(grid, step.cell, step.digit);
  else for (const { cell, digits } of step.eliminations) eliminate(grid, cell, digits);
}

/**
 * A puzzle's grade: that of the hardest technique the solver needs, or undefined if the techniques can't solve it (or
 * there is nothing to solve). The grade says nothing about uniqueness; check that with `countSolutions`.
 */
export function gradePuzzle(givens: string): Grade | undefined {
  const { solution, hardest } = solveLikeAPlayer(givens);
  return solution === undefined ? undefined : hardest?.grade;
}
