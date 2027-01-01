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

/** A player's standing in a game: the latest date done on its day, the streak ending there and the last 14 days. */
export interface StandingRow {
  game: GameSlug;
  lastDate: CalendarDate;
  streak: number;
  /** Bit n is whether `lastDate` minus n days was done on its day. */
  recentDays: number;
}

/** A player's standing as stored, with the revision every write moves. */
export interface StoredStanding extends StandingRow {
  playerId: string;
  revision: number;
}

/** A standing a repair writes, over the revision it read, or none if it found the row missing. */
export interface StandingRepair {
  standing: StandingRow;
  revisionRead: number | undefined;
}

/**
 * How many of a standing's days from `from` to `to` (inclusive) were done on their day: the set bits of `recentDays`
 * between those dates' positions, worked out once per standing rather than once per bit.
 */
export function daysDoneBetween(standing: StandingRow, from: CalendarDate, to: CalendarDate): number {
  const newest = Math.max(0, daysBetween(to, standing.lastDate));
  const oldest = Math.min(RECENT_DAYS - 1, daysBetween(from, standing.lastDate));
  let done = 0;
  for (let daysBack = newest; daysBack <= oldest; daysBack += 1) {
    if (isDoneDaysBack(standing, daysBack)) done += 1;
  }
  return done;
}

/** Whether a standing's day `daysBack` days before its `lastDate` was done on its day (within its 14 days). */
export function isDoneDaysBack(standing: StandingRow, daysBack: number): boolean {
  return daysBack >= 0 && daysBack < RECENT_DAYS && (standing.recentDays & (1 << daysBack)) !== 0;
}

/**
 * The run of days done on their day ending `daysBack` days before a standing's `lastDate`, or 0 if that day wasn't
 * done, counted through the 14 days: exact when the run ends within them, whatever the stored streak says (a day that
 * arrived late sets its bit but leaves the streak). A run that reaches the 14th day may be longer than 14 days can
 * show: then it's the stored streak less the days after it, if that's more. Behind a day dated after it, the stored
 * streak no longer covers it, so such a run shows as at most 11 to 13 days (as the later day is 2 days ahead or 1,
 * and today is done or not).
 */
export function streakEndingDaysBack(standing: StandingRow, daysBack: number): number {
  let run = 0;
  while (isDoneDaysBack(standing, daysBack + run)) run += 1;
  if (run === 0 || daysBack + run < RECENT_DAYS) return run;
  return Math.max(standing.streak - daysBack, run);
}

/**
 * `recentDays` for days done on their day (sorted, without repeats, ending at the standing's `lastDate`), as the UPSERT
 * keeps it: bit n for `lastDate` minus n, within 14 days. Only the last 14 days are read, however long the history.
 */
export function recentDaysOf(sortedDays: readonly CalendarDate[]): number {
  const lastDate = sortedDays.at(-1);
  if (lastDate === undefined) return 0;
  let recentDays = 0;
  for (let index = sortedDays.length - 1; index >= 0; index -= 1) {
    const daysBack = daysBetween(sortedDays[index]!, lastDate);
    if (daysBack >= RECENT_DAYS) break;
    recentDays |= 1 << daysBack;
  }
  return recentDays;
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

    /**
     * Writes a repair's standings in one batch: each over the revision it read only if that revision hasn't moved,
     * and each it found missing only if it still is.
     */
    async storeRepaired(playerId: string, repairs: readonly StandingRepair[], at: string): Promise<void> {
      if (repairs.length === 0) return;
      await db.batch(
        repairs.map(({ standing: { game, lastDate, streak, recentDays }, revisionRead }) => {
          const values = [playerId, game, lastDate, streak, recentDays, at];
          return revisionRead === undefined
            ? db.prepare(INSERT_REPAIRED_STANDING).bind(...values)
            : db.prepare(REPAIR_STANDING).bind(...values, revisionRead);
        }),
      );
    },

    /** Some players' standings in every game, in one query (the IDs bound as one JSON parameter). */
    async listByPlayers(playerIds: readonly string[]): Promise<StoredStanding[]> {
      const { results } = await db
        .prepare(
          `SELECT player_id, game, last_date, streak, recent_days, revision FROM player_standings
           WHERE player_id IN (SELECT value FROM json_each(?1))`,
        )
        .bind(JSON.stringify(playerIds))
        .all<{
          player_id: string;
          game: GameSlug;
          last_date: CalendarDate;
          streak: number;
          recent_days: number;
          revision: number;
        }>();
      return results.map((row) => ({
        playerId: row.player_id,
        game: row.game,
        lastDate: row.last_date,
        streak: row.streak,
        recentDays: row.recent_days,
        revision: row.revision,
      }));
    },
  };
}
