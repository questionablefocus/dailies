import { CELL_COUNT, type Difficulty, parsePuzzle, type SudokuPuzzle } from "../../games/sudoku/puzzle";
import { type LinePool, readLinePool } from "../puzzle-pool";

/** A difficulty shard's path under `data/`, such as `"sudoku/hard.txt"`. */
export function sudokuPoolPath(difficulty: Difficulty): string {
  return `sudoku/${difficulty}.txt`;
}

/**
 * One difficulty tier of Sudoku puzzles worked out ahead of time (`pnpm puzzles:build-sudoku-pool`, see `build-pool.ts`),
 * each proven to have one solution and graded by the human-technique solver, too slow for a publishing run. This module
 * is what the Worker needs: reading only the day's difficulty shard, never building it. A puzzle's repeat key is its
 * givens.
 */
export interface SudokuPool extends LinePool<SudokuPuzzle> {
  difficulty: Difficulty;
}

/** A difficulty shard file, one fixed 164-byte line per puzzle: `<81 givens> <81 solution>\n`. */
export function formatSudokuPool(puzzles: readonly SudokuPuzzle[]): string {
  return puzzles.map(({ givens, solution }) => `${givens} ${solution}\n`).join("");
}

const POOL_LINE = /^([0-9]{81}) ([1-9]{81})$/;

/**
 * Reads one difficulty shard cheaply enough for a publishing run: each line's 81-char givens are sliced off as written,
 * and a line is only parsed, strictly, when its puzzle is asked for. CI parses and re-checks every line.
 */
export function readSudokuPool(poolFile: string, difficulty: Difficulty): SudokuPool {
  const pool = readLinePool(poolFile, {
    keyOfLine: (line) => line.slice(0, CELL_COUNT),
    parseLine: (line) => parsePoolLine(line, difficulty),
  });
  return { ...pool, difficulty };
}

function parsePoolLine(line: string, difficulty: Difficulty): SudokuPuzzle {
  const [, givens, solution] = POOL_LINE.exec(line) ?? [];
  const puzzle = givens && solution ? parsePuzzle({ givens, solution, difficulty }) : undefined;
  if (!puzzle) throw new Error(`Not a Sudoku pool line: "${line}"`);
  return puzzle;
}
