import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { earliestDateOnEarth } from "../server/players/local-date";
import { PLAYER_COOKIE } from "../server/players/player-cookie";
import { accountPlayerId } from "../server/players/players";
import { createServices } from "../server/services";
import { addDays, type CalendarDate, type DateRange } from "../server/shared/calendar-date";
import { streaksOver } from "../server/stats/streaks";
import { Browser, onTheRealClock } from "./browser";
import { guessworkPlays } from "./fixture-plays";
import { inFriendsAs } from "./friends";
import { anotherSaveGetsThereFirst, daysFromToday, publishFixturePuzzle } from "./support";

/** The player and dates of the tests that save through the application services, on any dates. */
const PLAYER = accountPlayerId("standings-test");
const day = (offset: number) => addDays("2027-03-01", offset);
const noonOn = (date: CalendarDate) => new Date(`${date}T12:00:00Z`);
const weekFrom = (offset: number): DateRange => ({ from: day(offset), to: day(offset + 6) });
/** The tally of the test's one puzzle. */
const tally = () => env.DB.prepare("SELECT tally FROM puzzle_stats").first<{ tally: string }>();

/** Each puzzle `offsets` days after the 1st of March solved on its day by the player, one after another. */
async function solvedOnTheirDays(...offsets: number[]) {
  const { plays } = createServices(env);
  for (const offset of offsets) {
    // oxlint-disable-next-line no-await-in-loop -- one day after another
    const puzzle = await publishFixturePuzzle("word-guess", day(offset));
    // oxlint-disable-next-line no-await-in-loop -- one day after another
    await plays.saveProgress({
      playerId: PLAYER,
      puzzle,
      snapshot: guessworkPlays.solvedInOne(day(offset)),
      localDate: day(offset),
    });
  }
}

/** A player's Guesswork standing for the Friends board, or undefined if they have none. */
async function guessworkStanding(playerId: string, week: DateRange, now = new Date()) {
  const standings = await createServices(env).stats.standingsOf([playerId], week, now);
  return standings.get(playerId)?.find((standing) => standing.game === "word-guess");
}

/** What a standing should say, from the days done on their day as the stats page works out a streak. */
function expectedStanding(days: CalendarDate[], week: DateRange) {
  const lastDate = days.toSorted().at(-1)!;
  return {
    currentStreak: streaksOver(days, lastDate, { todayStillOpen: false }).current,
    doneInTheWeek: days.filter((date) => date >= week.from && date <= week.to).length,
  };
}

/** A player in Friends, with their player ID, who solves Guesswork puzzles through the API. */
async function signedInPlayer() {
  const { browser, accountId } = await inFriendsAs("Sam");
  return {
    playerId: accountPlayerId(accountId),
    solves: async (date: CalendarDate, localDate: CalendarDate) => {
      const saved = await browser.saveProgress("word-guess", date, guessworkPlays.solvedInOne(date), localDate);
      if (saved.status !== 200) throw new Error(`The save failed with ${saved.status}: ${await saved.text()}`);
    },
  };
}

describe("standings, kept up to date by saves", () => {
  // Signing in needs the real clock, so these save on the two dates that are always today somewhere: the earliest on
  // Earth and the day after, read once per test.
  let first: CalendarDate;
  let second: CalendarDate;
  let week: DateRange;
  beforeEach(() => {
    onTheRealClock();
    first = earliestDateOnEarth(new Date());
    second = addDays(first, 1);
    week = { from: first, to: second };
  });

  it("start when a signed-in player's play counts on its day", async () => {
    await publishFixturePuzzle("word-guess", first);
    const player = await signedInPlayer();

    await player.solves(first, first);

    expect(await guessworkStanding(player.playerId, week)).toEqual({
      game: "word-guess",
      ...expectedStanding([first], week),
    });
  });

  it("take the day when a play already solved is saved again on its day, its outcome the same", async () => {
    await publishFixturePuzzle("word-guess", first);
    const player = await signedInPlayer();

    await player.solves(first, second);
    const solvedLate = await guessworkStanding(player.playerId, week);
    await player.solves(first, first);

    expect(solvedLate).toBeUndefined();
    expect(await guessworkStanding(player.playerId, week)).toMatchObject(expectedStanding([first], week));
  });

  it("add the next day to the streak", async () => {
    await Promise.all([publishFixturePuzzle("word-guess", first), publishFixturePuzzle("word-guess", second)]);
    const player = await signedInPlayer();

    await player.solves(first, first);
    await player.solves(second, second);

    expect(await guessworkStanding(player.playerId, week)).toMatchObject(expectedStanding([first, second], week));
  });

  it("are only for account players: the same solve on its day gives a device's anonymous player none", async () => {
    await publishFixturePuzzle("word-guess", first);
    const device = new Browser();
    const player = await signedInPlayer();

    const saved = await device.saveProgress("word-guess", first, guessworkPlays.solvedInOne(first), first);
    await player.solves(first, first);
    const devicePlay = await (
      await device.request(`/api/v1/games/word-guess/puzzles/${first}`)
    ).json<{
      play: { onTheDay: boolean };
    }>();

    expect(saved.status).toBe(200);
    expect(devicePlay.play.onTheDay).toBe(true);
    expect(await guessworkStanding(device.cookie(PLAYER_COOKIE)!, week)).toBeUndefined();
    expect(await guessworkStanding(player.playerId, week)).toMatchObject(expectedStanding([first], week));
  });
});

describe("a standing's days", () => {
  // Through the application services with an account player, as sign-in can't move the clock between days.
  it("start the streak again after a missed day, and count every day in the week", async () => {
    await solvedOnTheirDays(0, 1, 3);

    expect(await guessworkStanding(PLAYER, weekFrom(0), noonOn(day(3)))).toMatchObject(
      expectedStanding([day(0), day(1), day(3)], weekFrom(0)),
    );
  });

  it("count a day that arrives late in its week at once", async () => {
    await solvedOnTheirDays(3, 1);

    expect(await guessworkStanding(PLAYER, weekFrom(0), noonOn(day(3)))).toMatchObject(
      expectedStanding([day(1), day(3)], weekFrom(0)),
    );
  });

  it("keep the last 14 days, enough for any viewer's week", async () => {
    await solvedOnTheirDays(0, 13, 14);

    expect(await guessworkStanding(PLAYER, weekFrom(8), noonOn(day(14)))).toMatchObject(
      expectedStanding([day(13), day(14)], weekFrom(8)),
    );
    expect(await guessworkStanding(PLAYER, weekFrom(0), noonOn(day(14)))).toMatchObject({ doneInTheWeek: 0 });
  });

  it("show no current streak once its last day is more than a day behind every date on Earth", async () => {
    await solvedOnTheirDays(0, 1);

    expect(await guessworkStanding(PLAYER, weekFrom(0), noonOn(day(2)))).toMatchObject({ currentStreak: 2 });
    expect(await guessworkStanding(PLAYER, weekFrom(0), noonOn(day(3)))).toMatchObject({ currentStreak: 0 });
  });
});

describe("a save that loses a race", () => {
  it("writes neither its puzzle's tally nor the player's standing, and the same save again writes both", async () => {
    const today = daysFromToday(0);
    const week = { from: today, to: today };
    const player = accountPlayerId("racer");
    const puzzle = await publishFixturePuzzle("word-guess", today);
    const { plays } = createServices(env);
    const save = (snapshot: unknown, ensurePlayerStored?: () => Promise<void>) =>
      plays.saveProgress({ playerId: player, puzzle, snapshot, localDate: today }, { ensurePlayerStored });
    await save(guessworkPlays.oneGuess(today));
    const tallyBefore = await tally();

    const lost = await save(guessworkPlays.solvedInTwo(today), anotherSaveGetsThereFirst(player));
    const afterTheLostSave = { tally: await tally(), standing: await guessworkStanding(player, week) };
    const retried = await save(guessworkPlays.solvedInTwo(today));

    expect(lost).toEqual({ saved: false, reason: "conflict" });
    expect(afterTheLostSave).toEqual({ tally: tallyBefore, standing: undefined });
    expect(retried.saved).toBe(true);
    expect(await tally()).not.toEqual(tallyBefore);
    expect(await guessworkStanding(player, week)).toMatchObject({ currentStreak: 1, doneInTheWeek: 1 });
  });
});
