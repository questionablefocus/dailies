import { describe, expect, it } from "vitest";

import { countsTowardStreak, isFinished, outcomeOf, parseOutcome } from "./outcome";
import { startProgress, submitMove, type SudokuProgress } from "./progress";
import { solvingMoves, sudokuPuzzle } from "./test-puzzles";

function solvedProgress(): SudokuProgress {
  return solvingMoves.reduce((progress, move) => {
    const submission = submitMove(sudokuPuzzle, progress, move);
    if (!submission.accepted) throw new Error(`move refused: ${submission.reason}`);
    return submission.progress;
  }, startProgress());
}

describe("A Sudoku play's outcome", () => {
  it("is solved or not, with the puzzle's difficulty", () => {
    expect(outcomeOf(sudokuPuzzle, startProgress())).toEqual({ solved: false, difficulty: "hard" });
    expect(outcomeOf(sudokuPuzzle, solvedProgress())).toEqual({ solved: true, difficulty: "hard" });
  });

  it("finishes the puzzle and counts toward the streak only once solved", () => {
    expect(isFinished({ solved: false, difficulty: "expert" })).toBe(false);
    expect(countsTowardStreak({ solved: false, difficulty: "expert" })).toBe(false);
    expect(isFinished({ solved: true, difficulty: "expert" })).toBe(true);
    expect(countsTowardStreak({ solved: true, difficulty: "expert" })).toBe(true);
  });

  it("reads a stored outcome, refusing one of the wrong shape", () => {
    expect(parseOutcome({ solved: true, difficulty: "medium", extra: 1 })).toEqual({
      solved: true,
      difficulty: "medium",
    });
    expect(parseOutcome({ solved: "yes", difficulty: "medium" })).toBeUndefined();
    expect(parseOutcome({ solved: true, difficulty: "easy" })).toBeUndefined();
    expect(parseOutcome(null)).toBeUndefined();
  });
});
