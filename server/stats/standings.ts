import type { GameSlug } from "../../games/catalog";
import { earliestDateOnEarth } from "../players/local-date";
import { isAccountPlayerId } from "../players/players";
import type { PlayChange, StatementsAfterPlayWrite } from "../plays/plays";
import { addDays, type DateRange } from "../shared/calendar-date";
import { createStandingsRepository, daysBackDone, type StoredStanding } from "./standings-repository";

/** How a player stands in a game on the Friends board. */
export interface Standing {
  game: GameSlug;
  /** Their run of days done on the day, while it's still current; 0 once it has lapsed. */
  currentStreak: number;
  /** Puzzles dated in the viewer's week that they did on the day. */
  doneInTheWeek: number;
}

/**
 * Each account player's standing in each game (the `player_standings` projection), for the Friends board: the latest
 * puzzle date done on its day, the streak ending there and the last 14 days. Kept up to date as saves make plays count
 * on their day; only account players have standings, as only they have friends.
 */
export function createStandingsProjection(db: D1Database) {
  const repository = createStandingsRepository(db);

  return {
    /**
     * The statement adding a day to the player's standing when the save makes the play count on its day, or none. It
     * runs only if the statement before it changed a row, and then always changes one itself.
     */
    standingsStatementsFor(change: PlayChange): StatementsAfterPlayWrite {
      const turnsOnTheDay = change.after.onTheDay && !change.before?.onTheDay;
      if (!turnsOnTheDay || !isAccountPlayerId(change.playerId)) return [];
      return [repository.addDayStatement(change.playerId, change.game, change.puzzleDate, change.savedAt)];
    },

    /**
     * Some players' standings in the games they've done a puzzle of on its day, in one query, with each week's count
     * for `week` (the viewer's Monday to Sunday). A streak stays current until its last day is more than a day behind
     * the earliest date on Earth, so it depends only on the moment, not on who's looking (PLAN.md §1.9).
     */
    async standingsOf(playerIds: readonly string[], week: DateRange, now: Date): Promise<Map<string, Standing[]>> {
      const lapsedBefore = addDays(earliestDateOnEarth(now), -1);
      const byPlayer = new Map<string, Standing[]>(playerIds.map((playerId) => [playerId, []]));
      for (const stored of await repository.listByPlayers(playerIds)) {
        byPlayer.get(stored.playerId)?.push(standingOf(stored, week, lapsedBefore));
      }
      return byPlayer;
    },
  };
}

function standingOf(stored: StoredStanding, week: DateRange, lapsedBefore: string): Standing {
  const daysDone = daysBackDone(stored.recentDays).map((daysBack) => addDays(stored.lastDate, -daysBack));
  return {
    game: stored.game,
    currentStreak: stored.lastDate >= lapsedBefore ? stored.streak : 0,
    doneInTheWeek: daysDone.filter((date) => date >= week.from && date <= week.to).length,
  };
}

export type StandingsProjection = ReturnType<typeof createStandingsProjection>;
