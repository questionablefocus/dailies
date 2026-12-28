import { type GameSlug, games } from "../../games/catalog";
import type { Plays, PlaySummary } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { type GamePlayerStats, type GamePuzzleStats, statsFor } from "./game-stats";
import { streaksOver } from "./streaks";

interface StatsEveryGameHas {
  /** Puzzles the player has started, whenever they played them. */
  puzzlesPlayed: number;
  /** Consecutive puzzle dates whose play counted toward the streak on the day. */
  currentStreak: number;
  bestStreak: number;
}

export type PlayerGameStatsOf<G extends GameSlug> = { game: G } & StatsEveryGameHas & GamePlayerStats<G>;

/** A player's stats for one game, discriminated by `game`. */
export type PlayerGameStats = { [G in GameSlug]: PlayerGameStatsOf<G> }[GameSlug];

interface PuzzleStatsEveryGameHas {
  /** Players who started the puzzle. */
  players: number;
  /** Plays that did enough to count toward the streak. */
  completions: number;
}

export type PuzzleStatsOf<G extends GameSlug> = { game: G } & PuzzleStatsEveryGameHas & GamePuzzleStats<G>;

/** Everyone's stats for one puzzle, discriminated by `game`. */
export type PuzzleStats = { [G in GameSlug]: PuzzleStatsOf<G> }[GameSlug];

/** Stats application service: read models over Plays, worked out when asked for. */
export function createStats(plays: Plays) {
  return {
    /** The player's stats for every game, with streaks measured up to their local `today`. */
    forPlayer(playerId: string, today: CalendarDate): Promise<PlayerGameStats[]> {
      return Promise.all(
        games.map(
          async ({ slug }) =>
            // Each game's stats are worked out by that game's rules, so they match its slug.
            playerGameStats(slug, await plays.listByPlayer(playerId, slug), today) as PlayerGameStats,
        ),
      );
    },

    /** The player's current daily streak in one game, worked out from their plays of it. */
    currentStreak(playsOfGame: readonly PlaySummary[], today: CalendarDate): number {
      return dailyStreaks(playsOfGame, today).current;
    },

    /** Everyone's stats for one puzzle. */
    async forPuzzle<G extends GameSlug>(puzzle: { id: string; game: G }): Promise<PuzzleStatsOf<G>> {
      const puzzlePlays = await plays.listByPuzzle(puzzle.id);
      const rules = statsFor(puzzle.game);
      return Object.assign(rules.puzzleStats(puzzlePlays), {
        game: puzzle.game,
        players: puzzlePlays.length,
        completions: puzzlePlays.filter(rules.isCompleted).length,
      });
    },
  };
}

function playerGameStats<G extends GameSlug>(
  game: G,
  plays: readonly PlaySummary[],
  today: CalendarDate,
): PlayerGameStatsOf<G> {
  const streak = dailyStreaks(plays, today);
  return Object.assign(statsFor(game).playerStats(plays, today), {
    game,
    puzzlesPlayed: plays.length,
    currentStreak: streak.current,
    bestStreak: streak.best,
  });
}

/** Runs of consecutive puzzle dates whose play counted toward the streak on the day. */
function dailyStreaks(plays: readonly PlaySummary[], today: CalendarDate) {
  return streaksOver(
    plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate),
    today,
  );
}

export type Stats = ReturnType<typeof createStats>;
