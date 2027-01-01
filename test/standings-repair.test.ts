import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import type { GameSlug } from "../games/rules";
import { earliestDateOnEarth } from "../server/players/local-date";
import { PLAYER_COOKIE } from "../server/players/player-cookie";
import { accountPlayerId } from "../server/players/players";
import { createServices } from "../server/services";
import { addDays, type CalendarDate } from "../server/shared/calendar-date";
import { Browser, onTheRealClock } from "./browser";
import {
  guessworkPlays,
  numberCrossPlays,
  sudokuPlays,
  sumStrikePlays,
  targetPlays,
  wordsmithPlays,
} from "./fixture-plays";
import { type ProgressOn, publishFixturePuzzle } from "./support";

const day = (offset: number) => addDays("2027-03-01", offset);

/** A solve of each game's fixture puzzle, whatever its date. */
const SOLVES: Record<GameSlug, ProgressOn> = {
  "word-guess": guessworkPlays.solvedInOne,
  anagram: wordsmithPlays.goalWordsOnly,
  target: targetPlays.solvedOnPar,
  "sum-strike": sumStrikePlays.solvedMistakeFree,
  sudoku: sudokuPlays.solved,
  "number-cross": numberCrossPlays.solved,
};

/** Each of `games`' puzzles `offsets` days after the 1st of March, solved on its day by `playerId`, in that order. */
async function solvedOnTheirDays(playerId: string, offsets: number[], games: GameSlug[] = ["word-guess"]) {
  const { plays } = createServices(env);
  for (const offset of offsets) {
    for (const game of games) {
      // oxlint-disable-next-line no-await-in-loop -- one save after another, as a player makes them
      const puzzle = await publishFixturePuzzle(game, day(offset));
      // oxlint-disable-next-line no-await-in-loop -- one save after another, as a player makes them
      await plays.saveProgress({ playerId, puzzle, snapshot: SOLVES[game](day(offset)), localDate: day(offset) });
    }
  }
}

/** The player's standings as stored, every column the repair writes. */
async function storedStandings(playerId: string) {
  const { results } = await env.DB.prepare(
    "SELECT game, last_date, streak, recent_days FROM player_standings WHERE player_id = ? ORDER BY game",
  )
    .bind(playerId)
    .all();
  return results;
}

/** The player's stats page, which repairs their standings from their plays. */
function statsPageFor(playerId: string, today: CalendarDate) {
  return createServices(env).stats.forPlayer(playerId, today);
}

describe("repairing standings from the owner's own plays", () => {
  it.each([
    ["days in a row", [0, 1, 2]],
    ["a missed day", [0, 1, 3, 5]],
    ["days more than 14 apart, and some within 14", [0, 2, 16, 17, 19]],
  ])("gives the rows that saves in order keep, with %s", async (_, offsets) => {
    const player = accountPlayerId(`in-order-${offsets.join("-")}`);
    await solvedOnTheirDays(player, offsets);
    const keptBySaves = await storedStandings(player);

    await env.DB.prepare("DELETE FROM player_standings WHERE player_id = ?").bind(player).run();
    await statsPageFor(player, day(offsets.at(-1)!));

    expect(await storedStandings(player)).toEqual(keptBySaves);
  });

  it("puts right a day that arrived late on the owner's next stats page", async () => {
    const player = accountPlayerId("late");
    await solvedOnTheirDays(player, [0, 2, 1]);
    const beforeTheRepair = await storedStandings(player);

    await statsPageFor(player, day(2));

    expect(beforeTheRepair).toMatchObject([{ last_date: day(2), streak: 1, recent_days: 0b111 }]);
    expect(await storedStandings(player)).toMatchObject([{ last_date: day(2), streak: 3, recent_days: 0b111 }]);
  });

  it("keeps a day saved between its two reads, rather than taking it away", async () => {
    const player = accountPlayerId("racing-a-save");
    await solvedOnTheirDays(player, [0, 2, 1]);
    const services = createServices(env);

    await services.stats.withStandingsRepaired(
      player,
      async () => {
        const plays = await services.plays.listStreakPlays(player);
        await solvedOnTheirDays(player, [3]);
        return plays;
      },
      new Date(),
    );
    const afterTheRace = await storedStandings(player);
    await statsPageFor(player, day(3));

    expect(afterTheRace).toMatchObject([{ last_date: day(3) }]);
    expect(await storedStandings(player)).toMatchObject([{ last_date: day(3), streak: 4, recent_days: 0b1111 }]);
  });

  it("writes one row a game at most, and nothing when the rows are right", async () => {
    const player = accountPlayerId("every-game");
    await solvedOnTheirDays(player, [0], Object.keys(SOLVES) as GameSlug[]);
    await env.DB.prepare("DELETE FROM player_standings WHERE player_id = ?").bind(player).run();
    const { db, statementsBatched } = countingBatches(env.DB);
    const stats = createServices({ ...env, DB: db }).stats;

    await stats.forPlayer(player, day(0));
    const firstRepair = [...statementsBatched];
    await stats.forPlayer(player, day(0));

    expect(firstRepair).toEqual([6]);
    expect(statementsBatched).toEqual([6]);
    expect(await storedStandings(player)).toHaveLength(6);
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

    await device.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
    const player = accountPlayerId(await accountThatClaimed(anonymousPlayer));
    const beforeTheHomePage = await storedStandings(player);
    const home = await device.request("/api/v1/games");

    expect(beforeTheHomePage).toEqual([]);
    expect(home.status).toBe(200);
    expect(await storedStandings(player)).toMatchObject([{ game: "word-guess", last_date: first, streak: 1 }]);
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

/** The database, counting the statements in each batch run through it. */
function countingBatches(db: D1Database) {
  const statementsBatched: number[] = [];
  const counting = new Proxy(db, {
    get(target, property) {
      if (property === "batch") {
        return (statements: D1PreparedStatement[]) => {
          statementsBatched.push(statements.length);
          return target.batch(statements);
        };
      }
      const value: unknown = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return { db: counting, statementsBatched };
}
