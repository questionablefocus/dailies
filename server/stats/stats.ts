import { type GameSlug, games } from "../../games/catalog";
import type { Plays, PlaySummary } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { type GamePlayerStats, type GamePuzzleStats, statsFor } from "./game-stats";
import { streaksOver } from "./streaks";

interface StatsEveryGameHas {
  /** Puzzles the player has made a move in, whenever they played them. */
  puzzlesPlayed: number;
  /** Consecutive puzzle dates whose play counted toward the streak on the day. */
  currentStreak: number;
  bestStreak: number;
}

export type PlayerGameStatsOf<G extends GameSlug> = { game: G } & StatsEveryGameHas & GamePlayerStats<G>;

/** A player's stats for one game, discriminated by `game`. */
export type PlayerGameStats = { [G in GameSlug]: PlayerGameStatsOf<G> }[GameSlug];

interface PuzzleStatsEveryGameHas {
  /** Players who have made a move in the puzzle. */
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
        games.map(async ({ slug }) => playerGameStats(slug, await plays.listByPlayer(playerId, slug), today)),
      );
    },

    /** The player's current daily streak in one game, worked out from their plays of it. */
    currentStreak(playsOfGame: readonly PlaySummary[], today: CalendarDate): number {
      return dailyStreaks(playsOfGame, today).current;
    },

    /** Everyone's stats for one puzzle. */
    async forPuzzle(puzzle: { id: string; game: GameSlug }): Promise<PuzzleStats> {
      const rules = statsFor(puzzle.game);
      const puzzlePlays = (await plays.listByPuzzle(puzzle.id)).filter(rules.hasStarted);
      // The game-specific stats come from `puzzle.game`'s own rules, so they match its slug.
      return {
        game: puzzle.game,
        players: puzzlePlays.length,
        completions: puzzlePlays.filter(rules.isCompleted).length,
        ...rules.puzzleStats(puzzlePlays),
      } as PuzzleStats;
    },
  };
}

function playerGameStats(game: GameSlug, allPlays: readonly PlaySummary[], today: CalendarDate): PlayerGameStats {
  const rules = statsFor(game);
  const plays = allPlays.filter(rules.hasStarted);
  const streak = dailyStreaks(plays, today);
  // The game-specific stats come from `game`'s own rules, so they match its slug.
  return {
    game,
    puzzlesPlayed: plays.length,
    currentStreak: streak.current,
    bestStreak: streak.best,
    ...rules.playerStats(plays, today),
  } as PlayerGameStats;
}

/** Runs of consecutive puzzle dates whose play counted toward the streak on the day. */
function dailyStreaks(plays: readonly PlaySummary[], today: CalendarDate) {
  return streaksOver(
    plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate),
    today,
  );
}

export type Stats = ReturnType<typeof createStats>;
