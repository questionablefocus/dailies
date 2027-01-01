import { describe, expect, it } from "vitest";

import { addDays, type CalendarDate } from "../shared/calendar-date";
import { currentStreakOver, streaksOver } from "./streaks";

describe("streaks", () => {
  it("are zero with no days played", () => {
    expect(streaksOver([], "2027-03-10")).toEqual({ current: 0, best: 0 });
  });

  it("count consecutive days up to today", () => {
    expect(streaksOver(["2027-03-08", "2027-03-09", "2027-03-10"], "2027-03-10")).toEqual({ current: 3, best: 3 });
  });

  it("stay current while today is still open and yesterday was played", () => {
    expect(streaksOver(["2027-03-08", "2027-03-09"], "2027-03-10")).toEqual({ current: 2, best: 2 });
  });

  it("end once a day has been missed", () => {
    expect(streaksOver(["2027-03-07", "2027-03-08"], "2027-03-10")).toEqual({ current: 0, best: 2 });
  });

  it("end when today is closed without extending them", () => {
    expect(streaksOver(["2027-03-08", "2027-03-09"], "2027-03-10", { todayStillOpen: false })).toEqual({
      current: 0,
      best: 2,
    });
  });

  it("keep the best run separate from the current one", () => {
    const days = ["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-05", "2027-03-09", "2027-03-10"];

    expect(streaksOver(days, "2027-03-10")).toEqual({ current: 2, best: 3 });
  });

  it("run across the end of a month, including a leap day", () => {
    expect(streaksOver(["2028-02-28", "2028-02-29", "2028-03-01"], "2028-03-01")).toEqual({ current: 3, best: 3 });
    expect(streaksOver(["2027-02-28", "2027-03-01"], "2027-03-01")).toEqual({ current: 2, best: 2 });
  });

  it("run across the end of a year", () => {
    expect(streaksOver(["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-02")).toEqual({ current: 3, best: 3 });
  });

  it("do not bridge a missing day at a month boundary", () => {
    expect(streaksOver(["2027-04-29", "2027-05-01"], "2027-05-01")).toEqual({ current: 1, best: 1 });
  });

  it("ignore the order and repeats of the days given", () => {
    expect(streaksOver(["2027-03-10", "2027-03-09", "2027-03-10"], "2027-03-10")).toEqual({ current: 2, best: 2 });
  });
});

/** The current streak counted a day at a time back from today, as a check on the halving. */
function countedDayByDay(days: readonly CalendarDate[], today: CalendarDate, todayStillOpen: boolean): number {
  const played = new Set(days);
  let day = todayStillOpen && !played.has(today) ? addDays(today, -1) : today;
  let length = 0;
  for (; played.has(day); day = addDays(day, -1)) length += 1;
  return length;
}

describe("the current streak alone", () => {
  it("ignores days after today, as a player in a later time zone may have", () => {
    expect(currentStreakOver(["2027-03-09", "2027-03-10", "2027-03-11"], "2027-03-10")).toBe(2);
  });

  it("counts a streak of ten years ending today", () => {
    const days = Array.from({ length: 3653 }, (_, index) => addDays("2027-03-10", -index));

    expect(currentStreakOver(days, "2027-03-10")).toBe(3653);
  });

  it("agrees with counting day by day on random histories, today open or closed", () => {
    const today = "2027-03-10";
    for (let trial = 0; trial < 500; trial += 1) {
      const days = Array.from({ length: 1 + (trial % 40) }, (_, index) =>
        addDays(today, -((index * 7 + trial * 13) % 45) + (trial % 3)),
      );
      for (const todayStillOpen of [true, false]) {
        expect(currentStreakOver(days, today, { todayStillOpen })).toBe(countedDayByDay(days, today, todayStillOpen));
      }
    }
  });
});
