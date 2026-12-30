import { type Difficulty, isDifficulty, parsePuzzle, type SudokuPuzzle } from "../../games/sudoku/puzzle";
import type { PuzzlePool } from "../puzzle-pool";

/** The pool file's path under `data/`. */
export const SUDOKU_POOL_PATH = "sudoku/pool.txt";

/**
 * Sudoku puzzles worked out ahead of time (`pnpm puzzles:build-sudoku-pool`, see `build-pool.ts`), each proven to have
 * one solution and graded by the human-technique solver, too slow for a publishing run. This module is what the
 * Worker needs: reading the pool, never building it. A puzzle's repeat key is its givens.
 */
export interface SudokuPool extends PuzzlePool<SudokuPuzzle> {
  /** The repeat keys of the pool's puzzles of one difficulty, in pool order. */
  repeatKeysOf(difficulty: Difficulty): readonly string[];
}

/** The pool file, one puzzle per line: its givens (its repeat key), its solution and its difficulty. */
export function formatSudokuPool(puzzles: readonly SudokuPuzzle[]): string {
  return puzzles.map(({ givens, solution, difficulty }) => `${givens} ${solution} ${difficulty}\n`).join("");
}

const POOL_LINE = /^([0-9]{81}) ([1-9]{81}) ([a-z]+)$/;

/**
 * Reads the pool file cheaply enough for a publishing run: each line's givens and difficulty are sliced off as
 * written, and a line is only parsed, strictly, when its puzzle is asked for. CI parses and re-checks every line.
 */
export function readSudokuPool(poolFile: string): SudokuPool {
  const lines = poolFile.split("\n").filter((line) => line.length > 0);
  const repeatKeys = lines.map((line) => line.slice(0, 81));
  return {
    repeatKeys,
    puzzleFor(repeatKey) {
      const line = lines[repeatKeys.indexOf(repeatKey)];
      return line === undefined ? undefined : parsePoolLine(line);
    },
    repeatKeysOf: (difficulty) => repeatKeys.filter((_, index) => lines[index]!.endsWith(` ${difficulty}`)),
  };
}

function parsePoolLine(line: string): SudokuPuzzle {
  const [, givens, solution, difficulty] = POOL_LINE.exec(line) ?? [];
  const puzzle = isDifficulty(difficulty) ? parsePuzzle({ givens, solution, difficulty }) : undefined;
  if (!puzzle) throw new Error(`Not a Sudoku pool line: "${line}"`);
  return puzzle;
}
