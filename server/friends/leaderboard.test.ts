import { describe, expect, it } from "vitest";

import { type BoardRow, ranked, type UnrankedRow } from "./leaderboard";

function someone(name: string, { done = 0, guessworkStreak = 0, you = false } = {}): UnrankedRow {
  return {
    id: you ? "you" : name,
    name,
    you,
    done,
    streaks: guessworkStreak > 0 ? [{ game: "word-guess", length: guessworkStreak }] : [],
  };
}

const you = (done: number) => someone("Alex", { done, you: true });
const placesOf = (rows: BoardRow[]) =>
  rows.map(({ rank, name, you: isYou }) => `${rank ?? "–"} ${isYou ? "You" : name}`);

describe("the board's order", () => {
  it("ranks by puzzles done this week, ties sharing a place (1, 1, 3), you first within yours, then by name", () => {
    const rows = [
      someone("Zoe", { done: 3 }),
      someone("Ann", { done: 5 }),
      someone("Sam", { done: 5 }),
      someone("Bea", { done: 3 }),
      you(5),
    ];

    expect(placesOf(ranked(rows, "all"))).toEqual(["1 You", "1 Ann", "1 Sam", "4 Bea", "4 Zoe"]);
  });

  it("puts everyone with nothing this week after the ranked rows, unranked, you first, then by name", () => {
    const rows = [someone("Zoe"), someone("Sam", { done: 2 }), someone("Ann"), you(0)];

    expect(placesOf(ranked(rows, "all"))).toEqual(["1 Sam", "– You", "– Ann", "– Zoe"]);
  });

  it("breaks a tie on one game's count by that game's streak, but not on every game's board", () => {
    const rows = [
      someone("Ann", { done: 4, guessworkStreak: 2 }),
      someone("Sam", { done: 4, guessworkStreak: 9 }),
      someone("Bea", { done: 4, guessworkStreak: 2 }),
    ];

    expect(placesOf(ranked(rows, "word-guess"))).toEqual(["1 Sam", "2 Ann", "2 Bea"]);
    expect(placesOf(ranked(rows, "target"))).toEqual(["1 Ann", "1 Bea", "1 Sam"]);
    expect(placesOf(ranked(rows, "all"))).toEqual(["1 Ann", "1 Bea", "1 Sam"]);
  });
});
