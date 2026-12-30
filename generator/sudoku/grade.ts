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

export type TechniqueName =
  | "naked single"
  | "hidden single"
  | "naked pair"
  | "hidden pair"
  | "pointing"
  | "naked triple"
  | "hidden triple"
  | "box/line reduction"
  | "X-wing"
  | "swordfish"
  | "XY-wing"
  | "simple colouring";

export interface Technique {
  name: TechniqueName;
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
  stepsByTechnique: Readonly<Partial<Record<TechniqueName, number>>>;
  /** How many steps techniques of each grade made. */
  stepsByGrade: Readonly<Record<Grade, number>>;
  /**
   * How many times the solver got stuck on singles, by the grade of the hardest technique it needed before it could
   * place another digit. Each is a point where every simpler technique was stuck, so unlike `stepsByGrade` it doesn't
   * count a step whose eliminations unlocked nothing, followed by another step of the same grade that did. The pool
   * asks for several stuck points at a puzzle's grade, so a tier's puzzles need its techniques more than once.
   */
  stuckPointsByGrade: Readonly<Record<Grade, number>>;
}

/**
 * Solves 81 givens (0 = empty) the way a player with pencil marks would: always the simplest technique that makes a
 * step, never guessing or backtracking. Stops unsolved when no technique makes a step, or if the givens clash.
 */
export function solveLikeAPlayer(givens: string, techniques: readonly Technique[] = TECHNIQUES): HumanSolve {
  const grid = candidateGridOf(givens);
  const stepsByTechnique: Partial<Record<TechniqueName, number>> = {};
  const stepsByGrade: Record<Grade, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  const stuckPointsByGrade: Record<Grade, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  if (!grid) return { solution: undefined, hardest: undefined, stepsByTechnique, stepsByGrade, stuckPointsByGrade };
  let hardestIndex = -1;
  /** The hardest technique since the last digit placed, while stuck on singles. */
  let hardestSincePlacing: Technique | undefined;
  let stuck = false;
  while (!stuck && !isFull(grid) && !isBroken(grid)) {
    const found = firstStep(grid, techniques);
    if (found) {
      applyStep(grid, found.step);
      hardestIndex = Math.max(hardestIndex, found.index);
      const technique = techniques[found.index]!;
      stepsByTechnique[technique.name] = (stepsByTechnique[technique.name] ?? 0) + 1;
      stepsByGrade[technique.grade] += 1;
      if (technique.grade !== "easy") {
        if (!hardestSincePlacing || isHarder(technique, hardestSincePlacing, techniques))
          hardestSincePlacing = technique;
      } else if (hardestSincePlacing) {
        stuckPointsByGrade[hardestSincePlacing.grade] += 1;
        hardestSincePlacing = undefined;
      }
    } else {
      stuck = true;
    }
  }
  return {
    solution: isFull(grid) ? digitsString(grid) : undefined,
    hardest: techniques[hardestIndex],
    stepsByTechnique,
    stepsByGrade,
    stuckPointsByGrade,
  };
}

function isHarder(technique: Technique, than: Technique, techniques: readonly Technique[]): boolean {
  return techniques.indexOf(technique) > techniques.indexOf(than);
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
