import type { Difficulty } from "../../games/sudoku/puzzle";
import { candidateGridOf, digitsString, isBroken, isFull } from "./candidates";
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
  type TechniqueStep,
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
  step: TechniqueStep;
}

/** Every technique the solver knows, simplest first (PLAN §1.2 "Sudoku rules"). */
export const TECHNIQUES: readonly Technique[] = [
  { name: "naked single", grade: "easy", step: nakedSingle },
  { name: "hidden single", grade: "easy", step: hiddenSingle },
  { name: "naked pair", grade: "medium", step: nakedPair },
  { name: "hidden pair", grade: "medium", step: hiddenPair },
  { name: "pointing", grade: "medium", step: pointing },
  { name: "naked triple", grade: "hard", step: nakedTriple },
  { name: "hidden triple", grade: "hard", step: hiddenTriple },
  { name: "box/line reduction", grade: "hard", step: boxLineReduction },
  { name: "X-wing", grade: "hard", step: xWing },
  { name: "swordfish", grade: "expert", step: swordfish },
  { name: "XY-wing", grade: "expert", step: xyWing },
  { name: "simple colouring", grade: "expert", step: simpleColouring },
];

export interface HumanSolve {
  /** The 81 digits, if the techniques solve the grid. */
  solution: string | undefined;
  /** The hardest technique used (by its place in `TECHNIQUES`), or undefined if nothing needed solving. */
  hardest: Technique | undefined;
}

/**
 * Solves 81 givens (0 = empty) the way a player with pencil marks would: always the simplest technique that makes a
 * step, never guessing or backtracking. Stops unsolved when no technique makes a step, or if the givens clash.
 */
export function solveLikeAPlayer(givens: string, techniques: readonly Technique[] = TECHNIQUES): HumanSolve {
  const grid = candidateGridOf(givens);
  if (!grid) return { solution: undefined, hardest: undefined };
  let hardestIndex = -1;
  for (;;) {
    if (isFull(grid) || isBroken(grid)) break;
    const index = techniques.findIndex((technique) => technique.step(grid));
    if (index === -1) break;
    hardestIndex = Math.max(hardestIndex, index);
  }
  return { solution: isFull(grid) ? digitsString(grid) : undefined, hardest: techniques[hardestIndex] };
}

/**
 * A puzzle's grade: that of the hardest technique the solver needs, or undefined if the techniques can't solve it (or
 * there is nothing to solve). The grade says nothing about uniqueness; check that with `countSolutions`.
 */
export function gradePuzzle(givens: string): Grade | undefined {
  const { solution, hardest } = solveLikeAPlayer(givens);
  return solution === undefined ? undefined : hardest?.grade;
}
