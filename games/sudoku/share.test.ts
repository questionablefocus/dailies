import { describe, expect, it } from "vitest";

import { shareText } from "./share";

const puzzleUrl = "https://dailies.questionablefocus.com/sudoku/2026-12-30";

describe("Sharing a Sudoku result", () => {
  it("shows the puzzle number, difficulty and the link to the puzzle, and no grid", () => {
    expect(shareText(12, { solved: true, difficulty: "hard" }, puzzleUrl)).toBe(`Sudoku #12 · Hard ✅\n${puzzleUrl}`);
    expect(shareText(3, { solved: true, difficulty: "expert" }, puzzleUrl)).toBe(`Sudoku #3 · Expert ✅\n${puzzleUrl}`);
  });

  it("has nothing to share before the puzzle is solved", () => {
    expect(shareText(12, { solved: false, difficulty: "medium" }, puzzleUrl)).toBeUndefined();
  });
});
