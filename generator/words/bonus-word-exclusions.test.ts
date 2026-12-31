import { describe, expect, it } from "vitest";

import { containsBlockedStem } from "./bonus-word-exclusions";

describe("strong profanity inside a longer word", () => {
  it("is found anywhere in the word", () => {
    expect(["horseshit", "cocksuckers", "motherfucker"].every(containsBlockedStem)).toBe(true);
    expect(["shiitake", "cocksure", "spitter"].some(containsBlockedStem)).toBe(false);
  });
});
