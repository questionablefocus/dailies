import { type GameSlug, games } from "../../games/catalog";
import { earliestDateOnEarth } from "../players/local-date";
import { isAccountPlayerId } from "../players/players";
import type { PlayChange, StatementsAfterPlayWrite, StreakPlay } from "../plays/plays";
import { addDays, type CalendarDate, type DateRange } from "../shared/calendar-date";
import {
  createStandingsRepository,
  daysDoneBetween,
  recentDaysOf,
  type RepairedStanding,
  type StandingToRepair,
  type StoredStanding,
} from "./standings-repository";
import { streaksOver } from "./streaks";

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
 * on their day, and repaired from the owner's own plays when their home or stats page reads them; only account players
 * have standings, as only they have friends.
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
    /**
     * Reads a player's plays with `readPlays`, as their home or stats page does, and repairs their standings from the
     * days those plays did on their day: a row started by a save (missing the days before it), a day that arrived
     * late, plays adopted at sign-in, or plays saved by an old Worker. The standings are read first, so a save landing
     * between the two reads moves a row's revision and its repair write changes nothing, rather than taking the day
     * away; a row missing when read is only started if it still is. Writes only the rows that differ, at most one a
     * game, and nothing for anonymous players.
     */
    async withStandingsRepaired<Plays extends Record<GameSlug, readonly StreakPlay[]>>(
      playerId: string,
      readPlays: () => Promise<Plays>,
      now: Date,
    ): Promise<Plays> {
      if (!isAccountPlayerId(playerId)) return readPlays();
      const read = new Map((await repository.listToRepair(playerId)).map((standing) => [standing.game, standing]));
      const plays = await readPlays();
      const repaired = games.flatMap(({ slug }) => {
        const standing = standingFromPlays(slug, plays[slug]);
        return standing && !isTheSame(standing, read.get(slug)) ? [standing] : [];
      });
      await repository.storeRepaired(playerId, repaired, read, now.toISOString());
      return plays;
    },

    async standingsOf(playerIds: readonly string[], week: DateRange, now: Date): Promise<Map<string, Standing[]>> {
      const lapsedBefore: CalendarDate = addDays(earliestDateOnEarth(now), -1);
      const byPlayer = new Map<string, Standing[]>(playerIds.map((playerId) => [playerId, []]));
      for (const stored of await repository.listByPlayers(playerIds)) {
        byPlayer.get(stored.playerId)?.push(standingOf(stored, week, lapsedBefore));
      }
      return byPlayer;
    },
  };
}

function standingOf(stored: StoredStanding, week: DateRange, lapsedBefore: CalendarDate): Standing {
  return {
    game: stored.game,
    currentStreak: stored.lastDate >= lapsedBefore ? stored.streak : 0,
    doneInTheWeek: daysDoneBetween(stored, week.from, week.to),
  };
}

/** A game's standing as the player's own plays say it should be, or none if no play of it was done on its day. */
function standingFromPlays(game: GameSlug, plays: readonly StreakPlay[]): RepairedStanding | undefined {
  const days = plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate);
  const lastDate = days.toSorted().at(-1);
  if (lastDate === undefined) return undefined;
  const { current: streak } = streaksOver(days, lastDate, { todayStillOpen: false });
  return { game, lastDate, streak, recentDays: recentDaysOf(lastDate, days) };
}

function isTheSame(repaired: RepairedStanding, stored: StandingToRepair | undefined): boolean {
  return (
    stored !== undefined &&
    stored.lastDate === repaired.lastDate &&
    stored.streak === repaired.streak &&
    stored.recentDays === repaired.recentDays
  );
}

export type StandingsProjection = ReturnType<typeof createStandingsProjection>;
