import { describe, expect, it } from "vitest";

import { guessworkPlays } from "./fixture-plays";
import { daysFromToday, newPlayer, publishFixturePuzzle } from "./support";

const { solvedInOne } = guessworkPlays;

/** Just outside the 7-day free window, in the archive. */
const archiveDate = () => daysFromToday(-7);
const olderArchiveDate = () => daysFromToday(-8);

async function wordGuessOnHomePage(player: Awaited<ReturnType<typeof newPlayer>>) {
  const { games } = await (await player.request("/api/v1/games")).json<{ games: { slug: string }[] }>();
  return games.find((game) => game.slug === "word-guess");
}

describe("the archive, open to everyone until the paywall", () => {
  it("shows puzzles older than the free week (-7 and -8 days) on their pages and through the API, while refusing future puzzles", async () => {
    const futureDate = daysFromToday(1);
    await Promise.all([
      publishFixturePuzzle("word-guess", archiveDate()),
      publishFixturePuzzle("word-guess", olderArchiveDate()),
      publishFixturePuzzle("word-guess", futureDate),
    ]);
    const player = await newPlayer();

    for (const date of [archiveDate(), olderArchiveDate()]) {
      // oxlint-disable-next-line no-await-in-loop -- check each archive boundary date cleanly
      const page = await player.request(`/word-guess/${date}`);
      // oxlint-disable-next-line no-await-in-loop
      const api = await player.loadPuzzle("word-guess", date);

      expect(page.status).toBe(200);
      // oxlint-disable-next-line no-await-in-loop
      expect(await page.text()).not.toContain("Archive coming soon");
      expect(api.status).toBe(200);
      // oxlint-disable-next-line no-await-in-loop
      expect(await api.json()).toMatchObject({ puzzle: { date }, play: null });
    }

    expect((await player.request(`/word-guess/${futureDate}`)).status).toBe(404);
    expect((await player.loadPuzzle("word-guess", futureDate)).status).toBe(404);
    expect((await player.saveProgress("word-guess", futureDate, solvedInOne(futureDate))).status).toBe(404);
    expect((await player.puzzleStats("word-guess", futureDate)).status).toBe(404);
  });

  it("saves progress on archive puzzles (-7 and -8 days), never counted as played on the day", async () => {
    await Promise.all([
      publishFixturePuzzle("word-guess", archiveDate()),
      publishFixturePuzzle("word-guess", olderArchiveDate()),
    ]);
    const player = await newPlayer();

    for (const date of [archiveDate(), olderArchiveDate()]) {
      // oxlint-disable-next-line no-await-in-loop -- verify each archive date saves cleanly
      const response = await player.saveProgress("word-guess", date, solvedInOne(date));
      expect(response.status).toBe(200);
      // oxlint-disable-next-line no-await-in-loop
      expect(await response.json()).toMatchObject({ play: { status: "finished", onTheDay: false } });
    }
  });

  it("counts an archive play in how everyone did", async () => {
    await publishFixturePuzzle("word-guess", archiveDate());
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
    await publishFixturePuzzle("word-guess", archiveDate());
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
    expect(await wordGuessOnHomePage(player)).toMatchObject({ currentStreak: 0 });
  });
});

describe("the home page's streak and recent puzzles", () => {
  it("counts a streak longer than the free week", async () => {
    const days = Array.from({ length: 10 }, (_, index) => daysFromToday(index - 9));
    await Promise.all(days.map((date) => publishFixturePuzzle("word-guess", date)));
    const player = await newPlayer();
    await player.playEachOnTheDay(
      "word-guess",
      days.map((date) => ({ date, progress: solvedInOne(date) })),
    );

    expect(await wordGuessOnHomePage(player)).toMatchObject({ currentStreak: 10 });
  });

  it("shows the week's plays and the streak alongside an archive play", async () => {
    const yesterday = daysFromToday(-1);
    await Promise.all(
      [archiveDate(), yesterday, daysFromToday(0)].map((date) => publishFixturePuzzle("word-guess", date)),
    );
    const player = await newPlayer();
    await player.playEachOnTheDay("word-guess", [{ date: yesterday, progress: solvedInOne(yesterday) }]);
    await player.saveProgress("word-guess", archiveDate(), solvedInOne(archiveDate()));
    await player.saveProgress("word-guess", daysFromToday(0), { guesses: ["slate"] });

    expect(await wordGuessOnHomePage(player)).toMatchObject({
      currentStreak: 1,
      recent: [
        { date: daysFromToday(0), play: { status: "in_progress" } },
        { date: yesterday, play: { status: "finished" } },
      ],
    });
  });
});
