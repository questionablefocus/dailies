import { describe, expect, it } from "vitest";

import { shareText } from "./share";

const puzzleUrl = "https://dailies.questionablefocus.com/target/2026-12-30";

describe("Sharing a Target result", () => {
  it("shows the numbers used against par once solved, and the link to the puzzle", () => {
    expect(shareText(12, { solved: true, numbersUsed: 4, par: 3 }, puzzleUrl)).toBe(
      `Target #12 🎯 · 4 numbers (par 3)\n${puzzleUrl}`,
    );
  });

  it("has nothing to share before a solve", () => {
    expect(shareText(12, { solved: false, numbersUsed: null, par: 3 }, puzzleUrl)).toBeUndefined();
  });
});
