import { describe, expect, it } from "vitest";

import { type BoardRow, ranked } from "./leaderboard";

function row(name: string, done: number, streak = 0, you = false): BoardRow {
  return {
    id: you ? null : name,
    name: you ? "You" : name,
    you,
    rank: null,
    done,
    streaks: streak > 0 ? [{ game: "word-guess", length: streak }] : [],
  };
}

const placesOf = (rows: BoardRow[]) => rows.map(({ rank, name }) => `${rank ?? "–"} ${name}`);

describe("the board's order", () => {
  it("ranks by puzzles done this week, ties sharing a place (1, 1, 3), you first within yours, then by name", () => {
    const rows = [row("Zoe", 3), row("Ann", 5), row("Sam", 5), row("Bea", 3), row("You", 5, 0, true)];

    expect(placesOf(ranked(rows, "all"))).toEqual(["1 You", "1 Ann", "1 Sam", "4 Bea", "4 Zoe"]);
  });

  it("puts everyone with nothing this week after the ranked rows, unranked, you first, then by name", () => {
    const rows = [row("Zoe", 0), row("Sam", 2), row("Ann", 0), row("You", 0, 0, true)];

    expect(placesOf(ranked(rows, "all"))).toEqual(["1 Sam", "– You", "– Ann", "– Zoe"]);
  });

  it("breaks a tie on one game's count by its current streak, but not on the all-games board", () => {
    const rows = [row("Ann", 4, 2), row("Sam", 4, 9), row("Bea", 4, 2)];

    expect(placesOf(ranked(rows, "word-guess"))).toEqual(["1 Sam", "2 Ann", "2 Bea"]);
    expect(placesOf(ranked(rows, "all"))).toEqual(["1 Ann", "1 Bea", "1 Sam"]);
  });
});
