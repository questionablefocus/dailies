import { type GameSlug, games } from "../../games/catalog";
import { earliestDateOnEarth } from "../players/local-date";
import { isAccountPlayerId } from "../players/players";
import type { PlayChange, StatementsAfterPlayWrite, StreakPlay } from "../plays/plays";
import { addDays, type CalendarDate, type DateRange, daysBetween } from "../shared/calendar-date";
import { createStandingsRepository, daysDoneBetween, recentDaysOf, type StandingRow } from "./standings-repository";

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

function standingOf(stored: StandingRow, week: DateRange, lapsedBefore: CalendarDate): Standing {
  return {
    game: stored.game,
    currentStreak: stored.lastDate >= lapsedBefore ? stored.streak : 0,
    doneInTheWeek: daysDoneBetween(stored, week.from, week.to),
  };
}

/**
 * A game's standing as the player's own plays say it should be, or none if no play of it was done on its day. Reads
 * only the days it needs from the end (the streak, and the last 14), so it costs the same however long the history.
 */
function standingFromPlays(game: GameSlug, plays: readonly StreakPlay[]): StandingRow | undefined {
  const days = [...new Set(plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate))].toSorted();
  const lastDate = days.at(-1);
  if (lastDate === undefined) return undefined;
  return { game, lastDate, streak: streakEndingAtTheLast(days), recentDays: recentDaysOf(days) };
}

/**
 * The run of consecutive days ending at the last of `sortedDays` (sorted, without repeats), as `streaksOver` counts it
 * on that day. Day `i` starts such a run exactly when it is as many days before the last as there are days after it,
 * and that holds for every day in the run and none before it, so the run's start is found by halving: a few dates
 * read, however long the streak.
 */
function streakEndingAtTheLast(sortedDays: readonly CalendarDate[]): number {
  const last = sortedDays.length - 1;
  const inTheRun = (index: number) => daysBetween(sortedDays[index]!, sortedDays[last]!) === last - index;
  let [outside, inside] = [-1, last];
  while (inside - outside > 1) {
    const middle = Math.floor((outside + inside) / 2);
    if (inTheRun(middle)) inside = middle;
    else outside = middle;
  }
  return last - inside + 1;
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
