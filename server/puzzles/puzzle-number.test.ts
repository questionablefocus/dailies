import { describe, expect, it } from "vitest";

import { gameBySlug, games } from "../../games/catalog";
import { addDays } from "../shared/calendar-date";
import { puzzleNumber } from "./puzzle-number";

describe("puzzleNumber", () => {
  it("starts every game at #1 on its first puzzle date and increments by one each day", () => {
    for (const game of games) {
      expect(puzzleNumber(game.slug, game.firstPuzzleDate)).toBe(1);
      expect(puzzleNumber(game.slug, addDays(game.firstPuzzleDate, 1))).toBe(2);
      expect(puzzleNumber(game.slug, addDays(game.firstPuzzleDate, 13))).toBe(14);
    }
  });

  it("numbers each game relative to its own first puzzle date", () => {
    expect(puzzleNumber("word-guess", "2026-12-28")).toBe(1);
    expect(puzzleNumber("word-guess", "2027-01-10")).toBe(14);
    expect(puzzleNumber("target", gameBySlug.target.firstPuzzleDate)).toBe(1);
    expect(puzzleNumber("target", "2027-01-10")).toBe(13);
  });
});
