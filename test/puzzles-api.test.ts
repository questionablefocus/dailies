import { describe, expect, it } from "vitest";

import {
  daysFromToday,
  fixtureDefinitionOn,
  fixtureNumberCrossPuzzleOn,
  fixtureSudokuPuzzleOn,
  fixtureTargetPuzzleOn,
  newPlayer,
  playerCookies,
  publishFixturePuzzle,
  requestAsPlayer,
} from "./support";

describe("GET /api/v1/games", () => {
  it("lists each game with its puzzle for the player's today", async () => {
    const today = daysFromToday(0);
    const published = await publishFixturePuzzle("word-guess", today);

    const response = await requestAsPlayer("/api/v1/games");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      games: [
        expect.objectContaining({
          slug: "word-guess",
          name: "Guesswork",
          today: { date: today, puzzle: { date: today, number: published.number, play: null } },
          recent: [{ date: today, number: published.number, play: null }],
          currentStreak: 0,
        }),
        expect.objectContaining({
          slug: "anagram",
          today: { date: today, puzzle: null },
          recent: [],
          currentStreak: 0,
        }),
        expect.objectContaining({
          slug: "target",
          name: "Target",
          today: { date: today, puzzle: null },
          recent: [],
          currentStreak: 0,
        }),
        expect.objectContaining({
          slug: "sum-strike",
          name: "Sum Strike",
          today: { date: today, puzzle: null },
          recent: [],
          currentStreak: 0,
        }),
        expect.objectContaining({
          slug: "sudoku",
          name: "Sudoku",
          today: { date: today, puzzle: null },
          recent: [],
          currentStreak: 0,
        }),
        expect.objectContaining({
          slug: "number-cross",
          name: "Number Cross",
          today: { date: today, puzzle: null },
          recent: [],
          currentStreak: 0,
        }),
      ],
    });
  });

  it("includes the player's play of today's puzzle and their streak", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("word-guess", today);
    const player = await newPlayer();
    await player.playEachOnTheDay("word-guess", [{ date: today, progress: { guesses: ["slate", "crane"] } }]);

    const response = await player.request("/api/v1/games");
    const { games } = await response.json<{ games: unknown[] }>();

    expect(games[0]).toMatchObject({
      today: { puzzle: { play: { status: "finished", outcome: { solved: true, guesses: 2 } } } },
      currentStreak: 1,
    });
  });

  it("follows the player's time zone", async () => {
    const response = await requestAsPlayer("/api/v1/games", playerCookies({ timeZone: "Pacific/Kiritimati" }));
    const { games } = await response.json<{ games: { today: { date: string } }[] }>();

    expect(games[0]?.today.date).toBe("2027-03-11");
  });
});

describe("GET /api/v1/games/:game/puzzles/:date", () => {
  it("returns today's puzzle", async () => {
    const today = daysFromToday(0);
    const published = await publishFixturePuzzle("anagram", today);

    const response = await requestAsPlayer(`/api/v1/games/anagram/puzzles/${today}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      puzzle: {
        game: "anagram",
        date: today,
        number: published.number,
        definition: fixtureDefinitionOn("anagram", today),
      },
      play: null,
    });
  });

  it("gives players a Target puzzle's numbers, target and par, but never its solution", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("target", today);
    const { numbers, target, par } = fixtureTargetPuzzleOn(today);

    const response = await requestAsPlayer(`/api/v1/games/target/puzzles/${today}`);

    const { puzzle } = await response.json<{ puzzle: { definition: object } }>();
    expect(puzzle.definition).toEqual({ numbers, target, par });
    expect(puzzle.definition).not.toHaveProperty("solution");
  });

  it("gives players a Sudoku puzzle's givens and difficulty, but never its solution", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("sudoku", today);
    const { givens, difficulty } = fixtureSudokuPuzzleOn(today);

    const response = await requestAsPlayer(`/api/v1/games/sudoku/puzzles/${today}`);

    const { puzzle } = await response.json<{ puzzle: { definition: object } }>();
    expect(puzzle.definition).toEqual({ givens, difficulty });
    expect(puzzle.definition).not.toHaveProperty("solution");
  });

  it("gives players the whole Number Cross puzzle, whose grid holds the solution, for offline play", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("number-cross", today);

    const response = await requestAsPlayer(`/api/v1/games/number-cross/puzzles/${today}`);

    const { puzzle } = await response.json<{ puzzle: { definition: object } }>();
    expect(puzzle.definition).toEqual(fixtureNumberCrossPuzzleOn(today));
  });

  it("returns a puzzle from 6 days ago, the end of the free window", async () => {
    const sixDaysAgo = daysFromToday(-6);
    await publishFixturePuzzle("word-guess", sixDaysAgo);

    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${sixDaysAgo}`);

    expect(response.status).toBe(200);
  });

  it("refuses a puzzle 8 days old as locked", async () => {
    const eightDaysAgo = daysFromToday(-8);
    await publishFixturePuzzle("word-guess", eightDaysAgo);

    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${eightDaysAgo}`);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "locked" });
  });

  it("does not reveal tomorrow's puzzle", async () => {
    const tomorrow = daysFromToday(1);
    await publishFixturePuzzle("word-guess", tomorrow);

    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${tomorrow}`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_available" });
  });

  it("responds 404 when no puzzle was published for the date", async () => {
    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${daysFromToday(0)}`);

    expect(response.status).toBe(404);
  });

  it("responds 404 for an unknown game and 400 for a malformed date", async () => {
    expect((await requestAsPlayer(`/api/v1/games/chess/puzzles/${daysFromToday(0)}`)).status).toBe(404);
    expect((await requestAsPlayer("/api/v1/games/word-guess/puzzles/today")).status).toBe(400);
    expect((await requestAsPlayer("/api/v1/games/word-guess/puzzles/2027-02-30")).status).toBe(400);
  });
});
