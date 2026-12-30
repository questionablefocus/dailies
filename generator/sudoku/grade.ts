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

export interface Technique {
  name: string;
  /** The easiest difficulty whose puzzles may need it. */
  difficulty: Difficulty;
  step: TechniqueStep;
}

/** Every technique the solver knows, simplest first (PLAN §1.2 "Sudoku rules"). */
export const TECHNIQUES: readonly Technique[] = [
  { name: "naked single", difficulty: "medium", step: nakedSingle },
  { name: "hidden single", difficulty: "medium", step: hiddenSingle },
  { name: "naked pair", difficulty: "medium", step: nakedPair },
  { name: "hidden pair", difficulty: "medium", step: hiddenPair },
  { name: "pointing", difficulty: "medium", step: pointing },
  { name: "naked triple", difficulty: "hard", step: nakedTriple },
  { name: "hidden triple", difficulty: "hard", step: hiddenTriple },
  { name: "box/line reduction", difficulty: "hard", step: boxLineReduction },
  { name: "X-wing", difficulty: "hard", step: xWing },
  { name: "swordfish", difficulty: "expert", step: swordfish },
  { name: "XY-wing", difficulty: "expert", step: xyWing },
  { name: "simple colouring", difficulty: "expert", step: simpleColouring },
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
 * A puzzle's difficulty: that of the hardest technique the solver needs, or undefined if the techniques can't solve it
 * (or there is nothing to solve). The grade says nothing about uniqueness; check that with `countSolutions`.
 */
export function gradePuzzle(givens: string): Difficulty | undefined {
  const { solution, hardest } = solveLikeAPlayer(givens);
  return solution === undefined ? undefined : hardest?.difficulty;
}
