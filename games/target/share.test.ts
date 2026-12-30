import { describe, expect, it } from "vitest";

import { shareText } from "./share";

describe("Sharing a Target result", () => {
  it("shows the numbers used against par once solved", () => {
    expect(shareText(12, { solved: true, numbersUsed: 4, par: 3 })).toBe("Target #12 🎯 · 4 numbers (par 3)");
  });

  it("has nothing to share before a solve", () => {
    expect(shareText(12, { solved: false, numbersUsed: null, par: 3 })).toBeUndefined();
  });
});
