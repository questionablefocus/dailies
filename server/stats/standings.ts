import { isAccountPlayerId } from "../players/players";
import type { PlayChange, StatementsAfterPlayWrite } from "../plays/plays";
import { createStandingsRepository } from "./standings-repository";

/**
 * Each account player's standing in each game (the `player_standings` projection), for the Friends board: the latest
 * puzzle date done on its day, the streak ending there and the last 14 dates. Kept up to date as saves make plays count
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
  };
}

export type StandingsProjection = ReturnType<typeof createStandingsProjection>;
