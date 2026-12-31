import { describe, expect, it } from "vitest";

import { datesTodaySomewhere } from "./calendar-date";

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
