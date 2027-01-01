import { describe, expect, it } from "vitest";

import { datesTodaySomewhere, weekAround } from "./calendar-date";

describe("the dates that are today somewhere on Earth", () => {
  it("are yesterday and today (UTC) at midnight UTC, while UTC−12 is still on yesterday", () => {
    expect(datesTodaySomewhere(new Date("2027-01-10T00:00:00Z"))).toEqual(["2027-01-09", "2027-01-10"]);
  });

  it("include tomorrow from 10:00 UTC, when UTC+14 reaches it", () => {
    expect(datesTodaySomewhere(new Date("2027-01-10T09:59:59Z"))).toEqual(["2027-01-09", "2027-01-10"]);
    expect(datesTodaySomewhere(new Date("2027-01-10T10:00:00Z"))).toEqual(["2027-01-09", "2027-01-10", "2027-01-11"]);
  });

  it("leave yesterday out from noon UTC, when UTC−12 reaches today", () => {
    expect(datesTodaySomewhere(new Date("2027-01-10T11:59:59Z"))).toEqual(["2027-01-09", "2027-01-10", "2027-01-11"]);
    expect(datesTodaySomewhere(new Date("2027-01-10T12:00:00Z"))).toEqual(["2027-01-10", "2027-01-11"]);
  });
});

describe("the week around a date", () => {
  it("runs Monday to Sunday, whichever day of it the date is, across the end of a year", () => {
    const week = { from: "2026-12-28", to: "2027-01-03" };

    expect(["2026-12-28", "2026-12-31", "2027-01-03"].map(weekAround)).toEqual([week, week, week]);
    expect(weekAround("2027-01-04")).toEqual({ from: "2027-01-04", to: "2027-01-10" });
  });
});
