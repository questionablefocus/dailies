import { describe, expect, it } from "vitest";

import type { SumStrikeOutcome } from "./outcome";
import { shareText } from "./share";

const solvedOutcome: SumStrikeOutcome = { solved: true, mistakes: 1, restarts: 0 };

const puzzleUrl = "https://dailies.questionablefocus.com/sum-strike/2026-12-30";

describe("Sharing a Strikeout result", () => {
  it("shows the lives left in the solving attempt, and the link to the puzzle", () => {
    expect(shareText(12, solvedOutcome, puzzleUrl)).toBe(`Strikeout #12 ✅ solved · ❤️❤️🤍\n${puzzleUrl}`);
  });

  it("adds the restarts, if any", () => {
    expect(shareText(12, { solved: true, mistakes: 0, restarts: 1 }, puzzleUrl)).toBe(
      `Strikeout #12 ✅ solved · ❤️❤️❤️ · 1 restart\n${puzzleUrl}`,
    );
    expect(shareText(12, { solved: true, mistakes: 2, restarts: 3 }, puzzleUrl)).toBe(
      `Strikeout #12 ✅ solved · ❤️🤍🤍 · 3 restarts\n${puzzleUrl}`,
    );
  });

  it("has nothing to share before the puzzle is solved", () => {
    expect(shareText(12, { solved: false, mistakes: 3, restarts: 2 }, puzzleUrl)).toBeUndefined();
  });
});
