import { describe, expect, it } from "vitest";

import { earliestDateOnEarth, isTodaySomewhere, latestDateOnEarth, playerToday } from "./local-date";

const lateEveningUtc = new Date("2027-01-10T22:30:00Z");

describe("a player's today", () => {
  it("is the date in their time zone", () => {
    expect(playerToday("Europe/London", lateEveningUtc)).toBe("2027-01-10");
    expect(playerToday("Asia/Tokyo", lateEveningUtc)).toBe("2027-01-11");
    expect(playerToday("America/Los_Angeles", new Date("2027-01-11T05:00:00Z"))).toBe("2027-01-10");
  });

  it("falls back to the UTC date when the time zone is missing or unknown", () => {
    expect(playerToday(undefined, lateEveningUtc)).toBe("2027-01-10");
    expect(playerToday("Mars/Olympus_Mons", lateEveningUtc)).toBe("2027-01-10");
  });

  it("reaches the next day first in UTC+14", () => {
    expect(playerToday("Pacific/Kiritimati", new Date("2027-01-10T10:00:00Z"))).toBe("2027-01-11");
    expect(latestDateOnEarth(new Date("2027-01-10T10:00:00Z"))).toBe("2027-01-11");
  });

  it("is still the previous day in UTC−12 until noon UTC", () => {
    expect(playerToday("Etc/GMT+12", new Date("2027-01-10T11:00:00Z"))).toBe("2027-01-09");
    expect(earliestDateOnEarth(new Date("2027-01-10T11:00:00Z"))).toBe("2027-01-09");
  });

  it("ignores raw UTC offsets, which no browser reports, and falls back to the UTC date", () => {
    const morningUtc = new Date("2027-01-10T09:00:00Z");
    expect(playerToday("-23:59", morningUtc)).toBe("2027-01-10");
    expect(playerToday("+23:59", lateEveningUtc)).toBe("2027-01-10");
    expect(playerToday("-1200", morningUtc)).toBe("2027-01-10");
  });
});

describe("whether a date is today somewhere on Earth", () => {
  const noonUtc = new Date("2027-01-10T12:00:00Z");

  it("accepts the dates from UTC−12 to UTC+14", () => {
    expect(isTodaySomewhere("2027-01-10", noonUtc)).toBe(true);
    expect(isTodaySomewhere("2027-01-11", noonUtc)).toBe(true);
    expect(isTodaySomewhere("2027-01-10", new Date("2027-01-10T23:59:00Z"))).toBe(true);
    expect(isTodaySomewhere("2027-01-09", new Date("2027-01-10T11:59:00Z"))).toBe(true);
  });

  it("rejects dates that are not today anywhere", () => {
    expect(isTodaySomewhere("2027-01-09", noonUtc)).toBe(false);
    expect(isTodaySomewhere("2027-01-12", noonUtc)).toBe(false);
  });
});
