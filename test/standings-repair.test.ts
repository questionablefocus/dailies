import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { earliestDateOnEarth } from "../server/players/local-date";
import { PLAYER_COOKIE } from "../server/players/player-cookie";
import { accountPlayerId } from "../server/players/players";
import { createServices } from "../server/services";
import { createStandingsProjection } from "../server/stats/standings";
import { todaysGames } from "../server/today/todays-games";
import { Browser, onTheRealClock } from "./browser";
import { guessworkPlays } from "./fixture-plays";
import { day, EVERY_GAME, expectedStanding, guessworkStanding, noonOn, solvedOnTheirDays, weekFrom } from "./standings";
import { publishFixturePuzzle } from "./support";

afterEach(() => vi.restoreAllMocks());

/** The player's standings as stored, every column the repair writes. */
async function storedStandings(playerId: string) {
  const { results } = await env.DB.prepare(
    "SELECT game, last_date, streak, recent_days FROM player_standings WHERE player_id = ? ORDER BY game",
  )
    .bind(playerId)
    .all();
  return results;
}

async function revisionsOf(playerId: string) {
  const { results } = await env.DB.prepare("SELECT game, revision FROM player_standings WHERE player_id = ?")
    .bind(playerId)
    .all();
  return results;
}

function forgetStandingsOf(playerId: string) {
  return env.DB.prepare("DELETE FROM player_standings WHERE player_id = ?").bind(playerId).run();
}

/** What the player's stats page reads, which repairs their standings from their plays. */
function statsPageReadFor(playerId: string, today: string) {
  return createServices(env).stats.forPlayer(playerId, today);
}

/**
 * Repairs the player's standings around a read of their plays, with a save of another day landing after the plays are
 * read and before the repair writes, as a save from another device could.
 */
async function repairRacedBySave(playerId: string, racingDay: number) {
  const { plays } = createServices(env);
  await createStandingsProjection(env.DB).withStandingsRepaired(
    playerId,
    async () => {
      const read = await plays.listStreakPlays(playerId);
      await solvedOnTheirDays(playerId, [racingDay]);
      return read;
    },
    new Date(),
  );
}

describe("repairing standings from the owner's own plays", () => {
  it.each([
    ["days in a row", [0, 1, 2]],
    ["a missed day", [0, 1, 3, 5]],
    ["days more than 14 apart, and some within 14", [0, 2, 16, 17, 19]],
  ])("gives the rows that saves made in date order keep, with %s", async (_, offsets) => {
    const player = accountPlayerId(`in-order-${offsets.join("-")}`);
    await solvedOnTheirDays(player, offsets);
    const keptBySaves = await storedStandings(player);

    await forgetStandingsOf(player);
    await statsPageReadFor(player, day(offsets.at(-1)!));

    expect(await storedStandings(player)).toEqual(keptBySaves);
  });

  it("puts right a day that arrived late on the owner's next stats page", async () => {
    const player = accountPlayerId("late");
    const lookingOnDay2 = () => guessworkStanding(player, weekFrom(0), noonOn(day(2)));
    await solvedOnTheirDays(player, [0, 2, 1]);
    const beforeTheRepair = await lookingOnDay2();

    await statsPageReadFor(player, day(2));

    expect(beforeTheRepair).toMatchObject({ currentStreak: 1, doneInTheWeek: 3 });
    expect(await lookingOnDay2()).toMatchObject(expectedStanding([day(0), day(1), day(2)], weekFrom(0)));
  });

  it("keeps a day a save added after the plays were read, rather than taking it away", async () => {
    const player = accountPlayerId("racing-a-save");
    const lookingOnDay3 = () => guessworkStanding(player, weekFrom(0), noonOn(day(3)));
    await solvedOnTheirDays(player, [0, 2, 1]);

    await repairRacedBySave(player, 3);
    const afterTheRace = await lookingOnDay3();
    await statsPageReadFor(player, day(3));

    expect(afterTheRace).toMatchObject({ doneInTheWeek: 4 });
    expect(await lookingOnDay3()).toMatchObject(expectedStanding([day(0), day(1), day(2), day(3)], weekFrom(0)));
  });

  it("keeps a row a save started after the plays were read, when the repair found it missing", async () => {
    const player = accountPlayerId("racing-a-first-save");
    const lookingOnDay3 = () => guessworkStanding(player, weekFrom(0), noonOn(day(3)));
    await solvedOnTheirDays(player, [0, 1]);
    await forgetStandingsOf(player);

    await repairRacedBySave(player, 3);
    const afterTheRace = await lookingOnDay3();
    await statsPageReadFor(player, day(3));

    expect(afterTheRace).toMatchObject(expectedStanding([day(3)], weekFrom(0)));
    expect(await lookingOnDay3()).toMatchObject(expectedStanding([day(0), day(1), day(3)], weekFrom(0)));
  });

  it("writes one row a game at most, and nothing when the rows are right", async () => {
    const player = accountPlayerId("every-game");
    await solvedOnTheirDays(player, [0], EVERY_GAME);
    await forgetStandingsOf(player);

    await statsPageReadFor(player, day(0));
    const afterTheRepair = await revisionsOf(player);
    await statsPageReadFor(player, day(0));

    expect(afterTheRepair).toHaveLength(EVERY_GAME.length);
    expect(await revisionsOf(player)).toEqual(afterTheRepair);
  });

  it("never breaks the owner's home or stats page when its write fails, say with D1 out of writes", async () => {
    const player = accountPlayerId("out-of-writes");
    await solvedOnTheirDays(player, [0, 2, 1]);
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const services = createServices({ ...env, DB: withBatchesFailing(env.DB) });

    const pages = await Promise.allSettled([
      todaysGames(services, { playerId: player, today: day(2) }),
      services.stats.forPlayer(player, day(2)),
    ]);

    expect(pages.map((page) => page.status)).toEqual(["fulfilled", "fulfilled"]);
    expect(logged).toHaveBeenCalledTimes(2);
  });
});

describe("repairs on the home page", () => {
  it("give a signed-in account a standing for the plays it adopted from the device at sign-in", async () => {
    onTheRealClock();
    const first = earliestDateOnEarth(new Date());
    await publishFixturePuzzle("word-guess", first);
    const device = new Browser();
    await device.saveProgress("word-guess", first, guessworkPlays.solvedInOne(first), first);
    const anonymousPlayer = device.cookie(PLAYER_COOKIE)!;
    const week = { from: first, to: first };

    await device.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
    const player = accountPlayerId(await accountThatClaimed(anonymousPlayer));
    const beforeTheHomePage = await guessworkStanding(player, week);
    const home = await device.request("/api/v1/games");

    expect(beforeTheHomePage).toBeUndefined();
    expect(home.status).toBe(200);
    expect(await guessworkStanding(player, week)).toMatchObject(expectedStanding([first], week));
  });

  it("write nothing for a device's anonymous player", async () => {
    onTheRealClock();
    const first = earliestDateOnEarth(new Date());
    await publishFixturePuzzle("word-guess", first);
    const device = new Browser();
    await device.saveProgress("word-guess", first, guessworkPlays.solvedInOne(first), first);

    const pages = await Promise.all([device.request("/api/v1/games"), device.request("/api/v1/me/stats")]);

    expect(pages.map((page) => page.status)).toEqual([200, 200]);
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM player_standings").first()).toEqual({ count: 0 });
  });
});

async function accountThatClaimed(playerId: string): Promise<string> {
  const row = await env.DB.prepare("SELECT account_id FROM account_players WHERE player_id = ?")
    .bind(playerId)
    .first<{ account_id: string }>();
  if (!row) throw new Error(`No account claimed ${playerId}`);
  return row.account_id;
}

/** The database, except that every batch fails, as writes do once D1's daily budget is spent. */
function withBatchesFailing(db: D1Database): D1Database {
  return new Proxy(db, {
    get(target, property) {
      if (property === "batch") return () => Promise.reject(new Error("D1 is out of writes for today"));
      const value: unknown = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
