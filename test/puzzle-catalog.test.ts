import { describe, expect, it } from "vitest";

import { centralPuzzle } from "../games/anagram/test-puzzles";
import { fixtureDefinitions, publishFixturePuzzle, puzzleCatalog } from "./support";

function wordGuessPuzzleOn(date: string) {
  return { game: "word-guess" as const, date, definition: fixtureDefinitions["word-guess"], generatorVersion: "test" };
}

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

    const again = await puzzleCatalog().publish([
      { game: "anagram", date: "2027-01-10", definition: fixtureDefinitions.anagram, generatorVersion: "test" },
    ]);

    expect(again).toEqual({ published: false, reason: "already_published" });
  });

  it("publishes puzzles all or nothing: one already-published date means none are published", async () => {
    await publishFixturePuzzle("word-guess", "2027-01-10");

    const result = await puzzleCatalog().publish([wordGuessPuzzleOn("2027-01-09"), wordGuessPuzzleOn("2027-01-10")]);

    expect(result).toEqual({ published: false, reason: "already_published" });
    expect(await puzzleCatalog().find("word-guess", "2027-01-09")).toBeUndefined();
  });

  it.each([
    ["a malformed definition", { definition: { answer: "toolong" } }, "invalid_definition"],
    ["another game's definition", { definition: fixtureDefinitions.anagram }, "invalid_definition"],
    ["a date before the game's first puzzle", { date: "2026-12-27" }, "before_first_puzzle"],
    ["a malformed date", { date: "2027-1-10" }, "invalid_date"],
  ])("refuses %s", async (_, overrides, reason) => {
    const result = await puzzleCatalog().publish([
      {
        game: "word-guess",
        date: "2027-01-10",
        definition: fixtureDefinitions["word-guess"],
        generatorVersion: "test",
        ...overrides,
      },
    ]);

    expect(result).toEqual({ published: false, reason });
  });
});

describe("looking up published puzzles", () => {
  it("lists a game's published puzzles in a range and one field of every definition so far", async () => {
    await Promise.all([
      ...["2027-01-01", "2027-01-02", "2027-01-05"].map((date) => publishFixturePuzzle("word-guess", date)),
      publishFixturePuzzle("anagram", "2027-01-02"),
    ]);

    const catalog = puzzleCatalog();

    expect(await catalog.listPublished("word-guess", "2027-01-02", "2027-01-31")).toEqual([
      { date: "2027-01-02", number: 6 },
      { date: "2027-01-05", number: 9 },
    ]);
    expect(await catalog.listDefinitionField("anagram", "letters")).toEqual([centralPuzzle.letters]);
    expect(await catalog.listDefinitionField("word-guess", "answer")).toEqual(["crane", "crane", "crane"]);
    expect(await catalog.listDefinitionField("word-guess", "missing")).toEqual([undefined, undefined, undefined]);
  });
});
