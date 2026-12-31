import { describe, expect, it } from "vitest";

import { isIntBetween, isRecord } from "./parse";

describe("isRecord", () => {
  it("accepts plain objects", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(Object.create(null))).toBe(true);
  });

  it.each([null, undefined, [], [1, 2], "object", 42, true, NaN])("rejects %j", (value) => {
    expect(isRecord(value)).toBe(false);
  });
});

describe("isIntBetween", () => {
  it("accepts integers within the inclusive range", () => {
    expect(isIntBetween(0, 0, 10)).toBe(true);
    expect(isIntBetween(10, 0, 10)).toBe(true);
    expect(isIntBetween(Number.MAX_SAFE_INTEGER, 0)).toBe(true);
  });

  it.each([
    ["below min", -1, 0, 10],
    ["above max", 11, 0, 10],
    ["a fraction", 1.5, 0, 10],
    ["NaN", NaN, 0, 10],
    ["Infinity", Infinity, 0, undefined],
    ["-Infinity", -Infinity, -10, 10],
    ["an unsafe integer", Number.MAX_SAFE_INTEGER + 1, 0, undefined],
    ["a numeric string", "5", 0, 10],
    ["null", null, 0, 10],
  ])("rejects %s", (_, value, min, max) => {
    expect(isIntBetween(value, min, max)).toBe(false);
  });
});
