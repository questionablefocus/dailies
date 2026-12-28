import { describe, expect, it } from "vitest";

import { decideAccess } from "./access-policy";

const today = "2027-01-10";

describe("access to a puzzle", () => {
  it("is open for today and the six days before", () => {
    expect(decideAccess("2027-01-10", today)).toBe("open");
    expect(decideAccess("2027-01-04", today)).toBe("open");
  });

  it("is locked for archive puzzles older than the free window", () => {
    expect(decideAccess("2027-01-03", today)).toBe("locked");
    expect(decideAccess("2026-12-28", today)).toBe("locked");
  });

  it("is not yet available for future puzzles", () => {
    expect(decideAccess("2027-01-11", today)).toBe("not_yet_available");
  });

  it("opens the archive, but not the future, to players entitled to it", () => {
    expect(decideAccess("2026-12-28", today, { archive: true })).toBe("open");
    expect(decideAccess("2027-01-11", today, { archive: true })).toBe("not_yet_available");
  });
});
