import { type GameSlug, games } from "../../games/catalog";
import { earliestDateOnEarth } from "../players/local-date";
import { isAccountPlayerId } from "../players/players";
import type { PlayChange, StatementsAfterPlayWrite, StreakPlay } from "../plays/plays";
import { addDays, type CalendarDate, type DateRange, daysBetween } from "../shared/calendar-date";
import {
  createStandingsRepository,
  daysDoneBetween,
  recentDaysOf,
  type StandingRow,
  streakEndingDaysBack,
} from "./standings-repository";
import { onTheDayDates, runLengthEndingAt, sortedDistinct } from "./streaks";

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
     * Reads a player's plays with `readPlays`, as their home or stats page does, and repairs their standings from the
     * days those plays did on their day: a row started by a save (missing the days before it), a day that arrived
     * late, plays adopted at sign-in, or plays saved by an old Worker. The standings are read first, so a save landing
     * between the two reads moves a row's revision and its repair write changes nothing, rather than taking the day
     * away; a row missing when read is only started if it still is. Writes only the rows that differ, at most one a
     * game, and nothing for anonymous players. A repair that can't be written (D1 out of writes for the day, say) is
     * logged and left to the owner's next load: the page doesn't depend on it.
     */
    async withStandingsRepaired<PlaysByGame extends Record<GameSlug, readonly StreakPlay[]>>(
      playerId: string,
      readPlays: () => Promise<PlaysByGame>,
      now: Date,
    ): Promise<PlaysByGame> {
      if (!isAccountPlayerId(playerId)) return readPlays();
      const read = new Map((await repository.listByPlayers([playerId])).map((stored) => [stored.game, stored]));
      const plays = await readPlays();
      const repairs = games.flatMap(({ slug }) => {
        const standing = standingFromPlays(slug, plays[slug]);
        const stored = read.get(slug);
        return standing && !storedAs(standing, stored) ? [{ standing, revisionRead: stored?.revision }] : [];
      });
      try {
        await repository.storeRepaired(playerId, repairs, now.toISOString());
      } catch (error) {
        console.error("Couldn't repair standings; the owner's next home or stats page will try again", error);
      }
      return plays;
    },

    /**
     * Some players' standings in the games they've done a puzzle of on its day, in one query, with each week's count
     * for `week` (the viewer's Monday to Sunday). A streak stays current until its last day is more than a day behind
     * the earliest date on Earth, so it depends only on the moment, not on who's looking (PLAN.md §1.9), except the
     * viewer's own (`viewer`, when among them): theirs is judged by their own today, as their home and stats pages
     * judge it (`yourCurrentStreak`).
     */
    async standingsOf(
      playerIds: readonly string[],
      week: DateRange,
      now: Date,
      viewer?: { playerId: string; today: CalendarDate },
    ): Promise<Map<string, Standing[]>> {
      const lapsedBefore = addDays(earliestDateOnEarth(now), -1);
      const byPlayer = new Map<string, Standing[]>(playerIds.map((playerId) => [playerId, []]));
      for (const stored of await repository.listByPlayers(playerIds)) {
        const currentStreak =
          stored.playerId === viewer?.playerId
            ? yourCurrentStreak(stored, viewer.today)
            : everyonesCurrentStreak(stored, lapsedBefore);
        byPlayer.get(stored.playerId)?.push(standingOf(stored, week, currentStreak));
      }
      return byPlayer;
    },
  };
}

function standingOf(stored: StandingRow, week: DateRange, currentStreak: number): Standing {
  return { game: stored.game, currentStreak, doneInTheWeek: daysDoneBetween(stored, week.from, week.to) };
}

/** Someone's current streak as everyone sees it: current until its last day is behind `lapsedBefore`. */
function everyonesCurrentStreak(stored: StandingRow, lapsedBefore: CalendarDate): number {
  return stored.lastDate >= lapsedBefore ? stored.streak : 0;
}

/**
 * Your current streak as your home and stats pages count it by your today: the run ending at today, or at yesterday
 * while today isn't done, read from the standing's 14 days, so days dated after your today (saved on a device further
 * east) don't count yet. It matches your pages up to 11 to 13 days behind such a day (`streakEndingDaysBack`).
 */
function yourCurrentStreak(stored: StandingRow, today: CalendarDate): number {
  const todayDaysBack = daysBetween(today, stored.lastDate);
  return streakEndingDaysBack(stored, todayDaysBack) || streakEndingDaysBack(stored, todayDaysBack + 1);
}

/**
 * A game's standing as the player's own plays say it should be, or none if no play of it was done on its day: the run
 * ending at its last day, as `streaksOver` counts it, found by halving, and the last 14 days. Past sorting the days, it
 * reads only those, so it grows with the history only as the sort does.
 */
function standingFromPlays(game: GameSlug, plays: readonly StreakPlay[]): StandingRow | undefined {
  const days = sortedDistinct(onTheDayDates(plays));
  const lastDate = days.at(-1);
  if (lastDate === undefined) return undefined;
  return { game, lastDate, streak: runLengthEndingAt(days, days.length - 1), recentDays: recentDaysOf(days) };
}

/** Whether the stored row already says what the repair would write. */
function storedAs(repaired: StandingRow, stored: StandingRow | undefined): boolean {
  return (
    stored !== undefined &&
    stored.lastDate === repaired.lastDate &&
    stored.streak === repaired.streak &&
    stored.recentDays === repaired.recentDays
  );
}

export type StandingsProjection = ReturnType<typeof createStandingsProjection>;
