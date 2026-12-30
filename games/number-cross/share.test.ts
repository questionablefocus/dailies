import { describe, expect, it } from "vitest";

import type { NumberCrossOutcome } from "./outcome";
import { shareText } from "./share";

const solvedOutcome: NumberCrossOutcome = { solved: true, mistakes: 1, restarts: 0, size: "large" };

describe("Sharing a Number Cross result", () => {
  it("shows the size and the lives left in the solving attempt", () => {
    expect(shareText(3, solvedOutcome)).toBe("Number Cross #3 · Large ✅ · 🧡🧡🤍");
    expect(shareText(4, { ...solvedOutcome, mistakes: 0, size: "small" })).toBe("Number Cross #4 · Small ✅ · 🧡🧡🧡");
  });

  it("adds the restarts, if any", () => {
    expect(shareText(3, { ...solvedOutcome, restarts: 1 })).toBe("Number Cross #3 · Large ✅ · 🧡🧡🤍 · 1 restart");
    expect(shareText(3, { ...solvedOutcome, mistakes: 2, restarts: 3, size: "medium" })).toBe(
      "Number Cross #3 · Medium ✅ · 🧡🤍🤍 · 3 restarts",
    );
  });

  it("has nothing to share before the puzzle is solved", () => {
    expect(shareText(3, { ...solvedOutcome, solved: false, mistakes: 3 })).toBeUndefined();
  });
});
