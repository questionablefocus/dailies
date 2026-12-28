import { describe, expect, it } from "vitest";

import { daysFromToday, fixtureDefinitions, newPlayer, publishFixturePuzzle, requestAsPlayer } from "./support";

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
          today: { date: today, number: published.number, available: true, play: null },
          recent: [{ date: today, number: published.number, play: null }],
          currentStreak: 0,
        }),
        expect.objectContaining({
          slug: "anagram",
          today: { date: today, number: null, available: false, play: null },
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

    const response = await requestAsPlayer("/api/v1/games", { dailies_player: player.playerId, dailies_tz: "UTC" });
    const { games } = await response.json<{ games: { today: { play: unknown }; currentStreak: number }[] }>();

    expect(games[0]).toMatchObject({
      today: { play: { status: "finished", outcome: { solved: true, guesses: 2 } } },
      currentStreak: 1,
    });
  });

  it("follows the player's time zone", async () => {
    const response = await requestAsPlayer("/api/v1/games", { dailies_tz: "Pacific/Kiritimati" });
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
      puzzle: { game: "anagram", date: today, number: published.number, definition: fixtureDefinitions.anagram },
      play: null,
    });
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
