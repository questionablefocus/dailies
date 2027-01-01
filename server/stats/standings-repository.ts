import type { GameSlug } from "../../games/catalog";
import { type CalendarDate, daysBetween } from "../shared/calendar-date";

/** How many dates `recent_days` holds, ending at `last_date`: enough for any viewer's week. */
const RECENT_DAYS = 14;
const RECENT_DAYS_MASK = 2 ** RECENT_DAYS - 1;

/** How many days the arriving date (`?3`) is after the stored `last_date`: 0 or less for one that arrives late. */
const DAY_GAP = "CAST(julianday(excluded.last_date) - julianday(player_standings.last_date) AS INTEGER)";

/**
 * Adds a day done on its day (`?3`) to a player's standing in a game, only if the statement before it in the batch
 * changed a row, and always changing a row when it runs (the chain rule, `StatementsAfterPlayWrite`). No row starts a
 * streak of 1. The day after `last_date` adds one to the streak, a later day starts it again at 1, and either shifts
 * `recent_days` along (a shift of 14 or more leaves only the new day). A day that arrives late, not after `last_date`
 * (a solve made offline, or on another device in another time zone), keeps the streak and sets its bit if it's within
 * the 14 days, so a week's count is right at once; the owner's next repair mends the streak.
 */
const ADD_DAY = `
  INSERT INTO player_standings (player_id, game, last_date, streak, recent_days, revision, updated_at)
  SELECT ?1, ?2, ?3, 1, 1, 1, ?4 WHERE changes() > 0
  ON CONFLICT (player_id, game) DO UPDATE SET
    streak = CASE
      WHEN ${DAY_GAP} <= 0 THEN player_standings.streak
      WHEN ${DAY_GAP} = 1 THEN player_standings.streak + 1
      ELSE 1
    END,
    recent_days = CASE
      WHEN ${DAY_GAP} <= 0 THEN player_standings.recent_days | ((1 << -${DAY_GAP}) & ${RECENT_DAYS_MASK})
      ELSE ((player_standings.recent_days << ${DAY_GAP}) | 1) & ${RECENT_DAYS_MASK}
    END,
    last_date = MAX(player_standings.last_date, excluded.last_date),
    revision = player_standings.revision + 1,
    updated_at = excluded.updated_at`;

/** A player's standing in a game, as stored. */
export interface StoredStanding {
  playerId: string;
  game: GameSlug;
  lastDate: CalendarDate;
  streak: number;
  /** Bit n is whether `lastDate` minus n days was done on its day. */
  recentDays: number;
}

/** A standing as it should be, worked out from the player's own plays: the days done on their day, in any order. */
export interface RepairedStanding {
  game: GameSlug;
  lastDate: CalendarDate;
  streak: number;
  recentDays: number;
}

/** A player's standing as the repair reads it, with the revision its write must still find. */
export interface StandingToRepair extends RepairedStanding {
  revision: number;
}

/**
 * How many of a standing's days from `from` to `to` (inclusive) were done on their day: the set bits of `recentDays`
 * between those dates' positions, worked out once per standing rather than once per bit.
 */
export function daysDoneBetween(standing: StoredStanding, from: CalendarDate, to: CalendarDate): number {
  const newest = Math.max(0, daysBetween(to, standing.lastDate));
  const oldest = Math.min(RECENT_DAYS - 1, daysBetween(from, standing.lastDate));
  let done = 0;
  for (let daysBack = newest; daysBack <= oldest; daysBack += 1) {
    if ((standing.recentDays & (1 << daysBack)) !== 0) done += 1;
  }
  return done;
}

/** `recentDays` for `days` done on their day, as the UPSERT keeps it: bit n for `lastDate` minus n, within 14 days. */
export function recentDaysOf(lastDate: CalendarDate, days: readonly CalendarDate[]): number {
  let recentDays = 0;
  for (const day of days) {
    const daysBack = daysBetween(day, lastDate);
    if (daysBack >= 0 && daysBack < RECENT_DAYS) recentDays |= 1 << daysBack;
  }
  return recentDays & RECENT_DAYS_MASK;
}

/** Puts in a repaired standing only if no save has written it since the repair read it (at `?7`). */
const REPAIR_STANDING = `
  UPDATE player_standings SET last_date = ?3, streak = ?4, recent_days = ?5, revision = revision + 1, updated_at = ?6
  WHERE player_id = ?1 AND game = ?2 AND revision = ?7`;

/** Starts a standing from a repair only if it's still missing (a save may have started it since the repair read). */
const INSERT_REPAIRED_STANDING = `
  INSERT INTO player_standings (player_id, game, last_date, streak, recent_days, revision, updated_at)
  VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6)
  ON CONFLICT (player_id, game) DO NOTHING`;

/** The Stats context's `player_standings` table: each account player's standing in each game. */
export function createStandingsRepository(db: D1Database) {
  return {
    addDayStatement(playerId: string, game: GameSlug, date: CalendarDate, at: string): D1PreparedStatement {
      return db.prepare(ADD_DAY).bind(playerId, game, date, at);
    },

    /** A player's standings in every game (at most 6 rows), with their revisions, for a repair to read first. */
    async listToRepair(playerId: string): Promise<StandingToRepair[]> {
      const { results } = await db
        .prepare("SELECT game, last_date, streak, recent_days, revision FROM player_standings WHERE player_id = ?")
        .bind(playerId)
        .all<{ game: GameSlug; last_date: CalendarDate; streak: number; recent_days: number; revision: number }>();
      return results.map((row) => ({
        game: row.game,
        lastDate: row.last_date,
        streak: row.streak,
        recentDays: row.recent_days,
        revision: row.revision,
      }));
    },

    /**
     * Writes repaired standings in one batch: each over the one read (`read`, by game) only if its revision hasn't
     * moved, and each the repair found missing only if it still is.
     */
    async storeRepaired(
      playerId: string,
      repaired: readonly RepairedStanding[],
      read: ReadonlyMap<GameSlug, StandingToRepair>,
      at: string,
    ): Promise<void> {
      if (repaired.length === 0) return;
      await db.batch(
        repaired.map(({ game, lastDate, streak, recentDays }) => {
          const before = read.get(game);
          const values = [playerId, game, lastDate, streak, recentDays, at];
          return before
            ? db.prepare(REPAIR_STANDING).bind(...values, before.revision)
            : db.prepare(INSERT_REPAIRED_STANDING).bind(...values);
        }),
      );
    },

    /** Some players' standings in every game, in one query (the IDs bound as one JSON parameter). */
    async listByPlayers(playerIds: readonly string[]): Promise<StoredStanding[]> {
      const { results } = await db
        .prepare(
          `SELECT player_id, game, last_date, streak, recent_days FROM player_standings
           WHERE player_id IN (SELECT value FROM json_each(?1))`,
        )
        .bind(JSON.stringify(playerIds))
        .all<{ player_id: string; game: GameSlug; last_date: CalendarDate; streak: number; recent_days: number }>();
      return results.map((row) => ({
        playerId: row.player_id,
        game: row.game,
        lastDate: row.last_date,
        streak: row.streak,
        recentDays: row.recent_days,
      }));
    },
  };
}
