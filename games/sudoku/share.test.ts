import { describe, expect, it } from "vitest";

import { shareText } from "./share";

describe("Sharing a Sudoku result", () => {
  it("shows the puzzle number and difficulty, and no grid", () => {
    expect(shareText(12, { solved: true, difficulty: "hard" })).toBe("Sudoku #12 · Hard ✅");
    expect(shareText(3, { solved: true, difficulty: "expert" })).toBe("Sudoku #3 · Expert ✅");
  });

  it("has nothing to share before the puzzle is solved", () => {
    expect(shareText(12, { solved: false, difficulty: "medium" })).toBeUndefined();
  });
});
