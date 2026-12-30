import { describe, expect, it } from "vitest";

import type { SumStrikeOutcome } from "./outcome";
import { shareText } from "./share";

const solvedOutcome: SumStrikeOutcome = { solved: true, mistakes: 1, restarts: 0 };

describe("Sharing a Sum Strike result", () => {
  it("shows the lives left in the solving attempt", () => {
    expect(shareText(12, solvedOutcome)).toBe("Sum Strike #12 ✅ solved · ❤️❤️🤍");
  });

  it("adds the restarts, if any", () => {
    expect(shareText(12, { solved: true, mistakes: 0, restarts: 1 })).toBe(
      "Sum Strike #12 ✅ solved · ❤️❤️❤️ · 1 restart",
    );
    expect(shareText(12, { solved: true, mistakes: 2, restarts: 3 })).toBe(
      "Sum Strike #12 ✅ solved · ❤️🤍🤍 · 3 restarts",
    );
  });

  it("has nothing to share before the puzzle is solved", () => {
    expect(shareText(12, { solved: false, mistakes: 3, restarts: 2 })).toBeUndefined();
  });
});
