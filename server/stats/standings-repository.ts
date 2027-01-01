import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../shared/calendar-date";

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

/** The dates among the 14 ending at a standing's `lastDate` that were done on their day, by how many days before it. */
export function daysBackDone(recentDays: number): number[] {
  return Array.from({ length: RECENT_DAYS }, (_, daysBack) => daysBack).filter(
    (daysBack) => (recentDays & (1 << daysBack)) !== 0,
  );
}

/** The Stats context's `player_standings` table: each account player's standing in each game. */
export function createStandingsRepository(db: D1Database) {
  return {
    addDayStatement(playerId: string, game: GameSlug, date: CalendarDate, at: string): D1PreparedStatement {
      return db.prepare(ADD_DAY).bind(playerId, game, date, at);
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
