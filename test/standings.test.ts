import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { earliestDateOnEarth } from "../server/players/local-date";
import { createServices } from "../server/services";
import { addDays } from "../server/shared/calendar-date";
import { Browser, onTheRealClock } from "./browser";
import { guessworkPlays } from "./fixture-plays";
import { daysFromToday, publishFixturePuzzle } from "./support";

const ACCOUNT_PLAYER = "account:standings-test";
const day = (offset: number) => addDays("2027-03-01", offset);

interface Standing {
  player_id: string;
  last_date: string;
  streak: number;
  recent_days: number;
  revision: number;
}

async function standings(): Promise<Standing[]> {
  const { results } = await env.DB.prepare(
    "SELECT player_id, last_date, streak, recent_days, revision FROM player_standings WHERE game = 'word-guess'",
  ).all<Standing>();
  return results;
}

/** The earliest date on Earth and the day after: always today somewhere, so a signed-in player can save on them. */
const firstDay = () => earliestDateOnEarth(new Date());
const secondDay = () => addDays(firstDay(), 1);

/** Each puzzle `offsets` days after the 1st of March solved on its day by an account player, one after another. */
async function solvedOnTheirDays(...offsets: number[]) {
  const { plays } = createServices(env);
  for (const offset of offsets) {
    // oxlint-disable-next-line no-await-in-loop -- one day after another
    const puzzle = await publishFixturePuzzle("word-guess", day(offset));
    // oxlint-disable-next-line no-await-in-loop -- one day after another
    await plays.saveProgress({
      playerId: ACCOUNT_PLAYER,
      puzzle,
      snapshot: guessworkPlays.solvedInOne(day(offset)),
      localDate: day(offset),
    });
  }
}
/** A signed-in player whose saves are made on `localDate`, a date that is today somewhere on Earth. */
async function signedInPlayer() {
  const browser = new Browser();
  await browser.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
  return {
    solves: async (date: string, localDate: string) => {
      const saved = await browser.saveProgress("word-guess", date, guessworkPlays.solvedInOne(date), localDate);
      if (saved.status !== 200) throw new Error(`The save failed with ${saved.status}: ${await saved.text()}`);
    },
  };
}

describe("standings, kept up to date by saves", () => {
  // Signing in needs the real clock, so these use the two dates that are always today somewhere: the earliest on
  // Earth and the day after.
  beforeEach(onTheRealClock);

  it("start when a signed-in player's play counts on its day; a save that changes nothing writes nothing", async () => {
    await publishFixturePuzzle("word-guess", firstDay());
    const player = await signedInPlayer();

    await player.solves(firstDay(), firstDay());
    await player.solves(firstDay(), firstDay());

    expect(await standings()).toMatchObject([{ last_date: firstDay(), streak: 1, recent_days: 1, revision: 1 }]);
  });

  it("take the day when a play already solved is saved again on its day, its outcome the same", async () => {
    await publishFixturePuzzle("word-guess", firstDay());
    const player = await signedInPlayer();

    await player.solves(firstDay(), secondDay());
    const solvedLate = await standings();
    await player.solves(firstDay(), firstDay());

    expect(solvedLate).toEqual([]);
    expect(await standings()).toMatchObject([{ last_date: firstDay(), streak: 1, recent_days: 1 }]);
  });

  it("add the next day to the streak", async () => {
    await Promise.all([
      publishFixturePuzzle("word-guess", firstDay()),
      publishFixturePuzzle("word-guess", secondDay()),
    ]);
    const player = await signedInPlayer();

    await player.solves(firstDay(), firstDay());
    await player.solves(secondDay(), secondDay());

    expect(await standings()).toMatchObject([{ last_date: secondDay(), streak: 2, recent_days: 0b11, revision: 2 }]);
  });

  it("are only for account players, not a device's anonymous one", async () => {
    await publishFixturePuzzle("word-guess", firstDay());

    const saved = await new Browser().saveProgress("word-guess", firstDay(), guessworkPlays.solvedInOne(firstDay()));

    expect(saved.status).toBe(200);
    expect(await standings()).toEqual([]);
  });
});

describe("a standing's days", () => {
  // Through the application services with an account player, as sign-in can't move the clock between days.

  it("start the streak again after a missed day, keeping the days before in the last 14", async () => {
    await solvedOnTheirDays(0, 1, 3);

    expect(await standings()).toMatchObject([{ last_date: day(3), streak: 1, recent_days: 0b1101 }]);
  });

  it("keep only the last 14 days", async () => {
    await solvedOnTheirDays(0, 13);
    const withBothDays = await standings();
    await solvedOnTheirDays(14);

    expect(withBothDays).toMatchObject([{ last_date: day(13), streak: 1, recent_days: (1 << 13) | 1 }]);
    expect(await standings()).toMatchObject([{ last_date: day(14), streak: 2, recent_days: 0b11 }]);
  });

  it("change only the revision for a day before the latest, which the owner's next repair puts in", async () => {
    await solvedOnTheirDays(3, 1);

    expect(await standings()).toMatchObject([{ last_date: day(3), streak: 1, recent_days: 1, revision: 2 }]);
  });
});

describe("a save that loses a race", () => {
  it("writes neither its puzzle's tally nor the player's standing", async () => {
    const today = daysFromToday(0);
    const puzzle = await publishFixturePuzzle("word-guess", today);
    const { plays } = createServices(env);
    const save = (snapshot: unknown, ensurePlayerStored?: () => Promise<void>) =>
      plays.saveProgress({ playerId: "account:racer", puzzle, snapshot, localDate: today }, { ensurePlayerStored });
    await save(guessworkPlays.oneGuess(today));
    const tallyBefore = await env.DB.prepare("SELECT tally, revision FROM puzzle_stats").first();

    const lost = await save(guessworkPlays.solvedInTwo(today), async () => {
      // Another save gets to the play first, just before this one writes.
      await env.DB.prepare("UPDATE plays SET version = version + 1 WHERE player_id = 'account:racer'").run();
    });

    expect(lost).toEqual({ saved: false, reason: "conflict" });
    expect(await env.DB.prepare("SELECT tally, revision FROM puzzle_stats").first()).toEqual(tallyBefore);
    expect(await standings()).toEqual([]);
  });
});
