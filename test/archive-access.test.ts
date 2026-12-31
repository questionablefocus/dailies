import { beforeEach, describe, expect, it } from "vitest";

import { daysFromToday, fixtureAnswerOn, newPlayer, publishFixturePuzzle } from "./support";

/** A month old: well outside the 7-day free window, in the archive. */
const archiveDate = () => daysFromToday(-30);
const solvedInOne = (date: string) => ({ guesses: [fixtureAnswerOn(date)] });

beforeEach(async () => {
  await publishFixturePuzzle("word-guess", archiveDate());
});

describe("the archive, open to everyone until the paywall", () => {
  it("shows a puzzle older than the free week on its page", async () => {
    const player = await newPlayer();

    const response = await player.request(`/word-guess/${archiveDate()}`);

    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain("Archive coming soon");
  });

  it("gives the puzzle through the API", async () => {
    const player = await newPlayer();

    const response = await player.loadPuzzle("word-guess", archiveDate());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ puzzle: { date: archiveDate() }, play: null });
  });

  it("saves progress on it, never counted as played on the day", async () => {
    const player = await newPlayer();

    const response = await player.saveProgress("word-guess", archiveDate(), solvedInOne(archiveDate()));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ play: { status: "finished", onTheDay: false } });
  });

  it("counts an archive play in how everyone did", async () => {
    const player = await newPlayer();
    await player.saveProgress("word-guess", archiveDate(), solvedInOne(archiveDate()));

    const response = await player.puzzleStats("word-guess", archiveDate());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      stats: { players: 1, completions: 1, solveRate: 100 },
      yourOutcome: { solved: true, guesses: 1 },
    });
  });

  it("counts an archive play in the player's totals but never in a streak", async () => {
    const player = await newPlayer();
    await player.saveProgress("word-guess", archiveDate(), solvedInOne(archiveDate()));

    const { games } = await (await player.stats()).json<{ games: { game: string }[] }>();

    expect(games.find((game) => game.game === "word-guess")).toMatchObject({
      puzzlesPlayed: 1,
      wins: 1,
      currentStreak: 0,
      bestStreak: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
    });
  });

  it("still doesn't open a puzzle before its day, even when published", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(1));
    const player = await newPlayer();

    expect((await player.loadPuzzle("word-guess", daysFromToday(1))).status).toBe(404);
    expect((await player.saveProgress("word-guess", daysFromToday(1), { guesses: [] })).status).toBe(404);
  });
});

describe("the home page, with archive plays", () => {
  it("lists the week's puzzles and the streak as before, without reading archive plays into them", async () => {
    await Promise.all([daysFromToday(0), daysFromToday(-1)].map((date) => publishFixturePuzzle("word-guess", date)));
    const player = await newPlayer();
    await player.playEachOnTheDay("word-guess", [
      { date: daysFromToday(-1), progress: solvedInOne(daysFromToday(-1)) },
    ]);
    await player.saveProgress("word-guess", archiveDate(), solvedInOne(archiveDate()));
    await player.saveProgress("word-guess", daysFromToday(0), { guesses: ["slate"] });

    const { games } = await (await player.request("/api/v1/games")).json<{ games: { slug: string }[] }>();

    expect(games.find((game) => game.slug === "word-guess")).toMatchObject({
      currentStreak: 1,
      recent: [
        { date: daysFromToday(0), play: { status: "in_progress" } },
        { date: daysFromToday(-1), play: { status: "finished" } },
      ],
    });
  });
});
