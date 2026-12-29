import { describe, expect, it } from "vitest";

import type { TargetOutcome } from "./outcome";
import { shareText } from "./share";

const notStarted: TargetOutcome = {
  solved: false,
  revealed: false,
  tries: 0,
  numbersUsed: null,
  par: 3,
  closestAway: null,
};

describe("Sharing a Target result", () => {
  it("shows the tries and numbers used against par once solved", () => {
    const solved: TargetOutcome = { ...notStarted, solved: true, tries: 2, numbersUsed: 4, closestAway: 0 };

    expect(shareText(12, solved)).toBe("Target #12 🎯 solved in 2 tries · 4 numbers (par 3)");
  });

  it("uses the singular for one try", () => {
    const solved: TargetOutcome = { ...notStarted, solved: true, tries: 1, numbersUsed: 3, closestAway: 0 };

    expect(shareText(12, solved)).toBe("Target #12 🎯 solved in 1 try · 3 numbers (par 3)");
  });

  it("says how far away the closest try is while unfinished", () => {
    expect(shareText(12, { ...notStarted, tries: 2, closestAway: 3 })).toBe("Target #12 · closest 3 away");
  });

  it("says revealed once a solution is revealed, even after banking", () => {
    expect(shareText(12, { ...notStarted, revealed: true, tries: 1, closestAway: 3 })).toBe("Target #12 · revealed");
  });

  it("has nothing to share before the first try", () => {
    expect(shareText(12, notStarted)).toBeUndefined();
  });
});
