import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../shared/calendar-date";

/** How many dates `recent_days` holds, ending at `last_date`: enough for any viewer's week. */
export const RECENT_DAYS = 14;

/**
 * Adds a day done on its day (`?3`) to a player's standing in a game, only if the statement before it in the batch
 * changed a row, and always changing a row when it runs (the chain rule, `StatementsAfterPlayWrite`). No row starts a
 * streak of 1. The day after `last_date` adds one to the streak, a later day starts it again at 1, and either shifts
 * `recent_days` along and masks it to its 14 bits. A day not after `last_date` (two devices in different time zones)
 * changes only `revision`, and the owner's next repair puts it in.
 */
const ADD_DAY = `
  INSERT INTO player_standings (player_id, game, last_date, streak, recent_days, revision, updated_at)
  SELECT ?1, ?2, ?3, 1, 1, 1, ?4 WHERE changes() > 0
  ON CONFLICT (player_id, game) DO UPDATE SET
    streak = CASE
      WHEN excluded.last_date <= player_standings.last_date THEN player_standings.streak
      WHEN ${daysAfterLastDate()} = 1 THEN player_standings.streak + 1
      ELSE 1
    END,
    recent_days = CASE
      WHEN excluded.last_date <= player_standings.last_date THEN player_standings.recent_days
      WHEN ${daysAfterLastDate()} >= ${RECENT_DAYS} THEN 1
      ELSE ((player_standings.recent_days << ${daysAfterLastDate()}) | 1) & ${2 ** RECENT_DAYS - 1}
    END,
    last_date = MAX(player_standings.last_date, excluded.last_date),
    revision = player_standings.revision + 1,
    updated_at = excluded.updated_at`;

function daysAfterLastDate(): string {
  return "CAST(julianday(excluded.last_date) - julianday(player_standings.last_date) AS INTEGER)";
}

/** The Stats context's `player_standings` table: each account player's standing in each game. */
export function createStandingsRepository(db: D1Database) {
  return {
    addDayStatement(playerId: string, game: GameSlug, date: CalendarDate, at: string): D1PreparedStatement {
      return db.prepare(ADD_DAY).bind(playerId, game, date, at);
    },
  };
}
