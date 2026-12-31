import { describe, expect, it } from "vitest";

import { decideAccess } from "./access-policy";

const today = "2027-01-10";
const withoutTheArchive = { archive: false };
const withTheArchive = { archive: true };

describe("access to a puzzle", () => {
  it("is open for today and the six days before", () => {
    expect(decideAccess("2027-01-10", today, withoutTheArchive)).toBe("open");
    expect(decideAccess("2027-01-04", today, withoutTheArchive)).toBe("open");
  });

  it("is locked for archive puzzles older than the free window", () => {
    expect(decideAccess("2027-01-03", today, withoutTheArchive)).toBe("locked");
    expect(decideAccess("2026-12-28", today, withoutTheArchive)).toBe("locked");
  });

  it("is not yet available for future puzzles", () => {
    expect(decideAccess("2027-01-11", today, withoutTheArchive)).toBe("not_yet_available");
  });

  it("opens the archive, but not the future, to players entitled to it", () => {
    expect(decideAccess("2026-12-28", today, withTheArchive)).toBe("open");
    expect(decideAccess("2027-01-11", today, withTheArchive)).toBe("not_yet_available");
  });
});
