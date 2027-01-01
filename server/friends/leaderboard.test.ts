import { describe, expect, it } from "vitest";

import type { GameSlug } from "../../games/catalog";
import { accountPlayerId } from "../players/players";
import type { Standing } from "../stats/standings";
import { type BoardRow, boardFor, ranked, type UnrankedRow } from "./leaderboard";

function someone(name: string, { done = 0, streak = 0, you = false } = {}): UnrankedRow {
  return { id: you ? "you" : name, name, you, done, streak };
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

    expect(placesOf(ranked(rows))).toEqual(["1 You", "1 Ann", "1 Sam", "4 Bea", "4 Zoe"]);
  });

  it("puts everyone with nothing this week after the ranked rows, unranked, you first, then by name", () => {
    const rows = [someone("Zoe"), someone("Sam", { done: 2 }), someone("Ann"), you(0)];

    expect(placesOf(ranked(rows))).toEqual(["1 Sam", "– You", "– Ann", "– Zoe"]);
  });
});

/** Everyone's standings, as Stats would read them: each friend's by their name, as their account ID. */
function standingsOf(everyone: Record<string, Partial<Record<GameSlug, [done: number, streak: number]>>>) {
  const byPlayer = new Map<string, Standing[]>(
    Object.entries(everyone).map(([name, games]) => [
      accountPlayerId(name),
      Object.entries(games).map(([game, [doneInTheWeek, currentStreak]]) => ({
        game: game as GameSlug,
        doneInTheWeek,
        currentStreak,
      })),
    ]),
  );
  return { standingsOf: async () => byPlayer };
}

describe("one game's board and every game's", () => {
  const followed = ["Ann", "Sam", "Bea"].map((name) => ({
    accountId: name,
    person: { publicId: name, displayName: name },
  }));
  const viewer = { accountId: "Alex", displayName: "Alex", today: "2027-01-01" };

  it("breaks a tie on one game's count by that game's streak, showing it, but not on every game's board", async () => {
    const stats = standingsOf({
      Ann: { "word-guess": [4, 2], target: [1, 1] },
      Sam: { "word-guess": [4, 9] },
      Bea: { "word-guess": [4, 2], target: [1, 5] },
    });
    const boardOf = (view: "all" | GameSlug) => boardFor(stats, followed, viewer, view, new Date());

    const guesswork = (await boardOf("word-guess")).rows;
    const target = (await boardOf("target")).rows;
    const all = (await boardOf("all")).rows;

    expect(placesOf(guesswork)).toEqual(["1 Sam", "2 Ann", "2 Bea", "– You"]);
    expect(guesswork.map((row) => row.streak)).toEqual([9, 2, 2, 0]);
    expect(placesOf(target)).toEqual(["1 Bea", "2 Ann", "– You", "– Sam"]);
    expect(placesOf(all)).toEqual(["1 Ann", "1 Bea", "3 Sam", "– You"]);
    expect(all.map((row) => row.streak)).toEqual([0, 0, 0, 0]);
  });
});
