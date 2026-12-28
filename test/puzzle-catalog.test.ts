import { describe, expect, it } from "vitest";

import { fixtureDefinitions, publishFixturePuzzle, puzzleCatalog } from "./support";

describe("publishing puzzles", () => {
  it("numbers each puzzle by days since the game's first puzzle", async () => {
    const first = await publishFixturePuzzle("word-guess", "2026-12-28");
    const later = await publishFixturePuzzle("word-guess", "2027-01-10");

    expect(first.number).toBe(1);
    expect(later.number).toBe(14);
    expect(later.id).toMatch(/^[0-9A-Z]{26}$/);
  });

  it("refuses a second puzzle for the same game and date", async () => {
    await publishFixturePuzzle("anagram", "2027-01-10");

    const again = await puzzleCatalog().publish({
      game: "anagram",
      date: "2027-01-10",
      definition: fixtureDefinitions.anagram,
      generatorVersion: "test",
    });

    expect(again).toEqual({ published: false, reason: "already_published" });
  });

  it.each([
    ["a malformed definition", { definition: { answer: "toolong" } }, "invalid_definition"],
    ["another game's definition", { definition: fixtureDefinitions.anagram }, "invalid_definition"],
    ["a date before the game's first puzzle", { date: "2026-12-27" }, "before_first_puzzle"],
    ["a malformed date", { date: "2027-1-10" }, "invalid_date"],
  ])("refuses %s", async (_, overrides, reason) => {
    const result = await puzzleCatalog().publish({
      game: "word-guess",
      date: "2027-01-10",
      definition: fixtureDefinitions["word-guess"],
      generatorVersion: "test",
      ...overrides,
    });

    expect(result).toEqual({ published: false, reason });
  });
});

describe("looking up published puzzles", () => {
  it("lists a game's published dates in a range and every definition used so far", async () => {
    await Promise.all([
      ...["2027-01-01", "2027-01-02", "2027-01-05"].map((date) => publishFixturePuzzle("word-guess", date)),
      publishFixturePuzzle("anagram", "2027-01-02"),
    ]);

    const catalog = puzzleCatalog();

    expect(await catalog.listPublishedDates("word-guess", "2027-01-02", "2027-01-31")).toEqual([
      "2027-01-02",
      "2027-01-05",
    ]);
    expect(await catalog.listUsedDefinitions("anagram")).toEqual([fixtureDefinitions.anagram]);
  });
});
