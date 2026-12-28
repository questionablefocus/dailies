import { type GameSlug, games } from "../../games/catalog";
import type { Plays, PlaySummary } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { statsFor } from "./game-stats";
import { streaksOver } from "./streaks";

export interface PlayerGameStats {
  game: GameSlug;
  /** Puzzles the player has started, whenever they played them. */
  puzzlesPlayed: number;
  /** Consecutive puzzle dates whose play counted toward the streak on the day. */
  currentStreak: number;
  bestStreak: number;
  [gameSpecific: string]: unknown;
}

export interface PuzzleStats {
  /** Players who started the puzzle. */
  players: number;
  /** Plays that did enough to count toward the streak. */
  completions: number;
  [gameSpecific: string]: unknown;
}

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
      const puzzlePlays = await plays.listByPuzzle(puzzle.id);
      const rules = statsFor(puzzle.game);
      return {
        players: puzzlePlays.length,
        completions: puzzlePlays.filter(rules.isCompleted).length,
        ...rules.puzzleStats(puzzlePlays),
      };
    },
  };
}

function playerGameStats(game: GameSlug, plays: readonly PlaySummary[], today: CalendarDate): PlayerGameStats {
  const streak = dailyStreaks(plays, today);
  return {
    game,
    puzzlesPlayed: plays.length,
    currentStreak: streak.current,
    bestStreak: streak.best,
    ...statsFor(game).playerStats(plays, today),
  };
}

/** Runs of consecutive puzzle dates whose play counted toward the streak on the day. */
function dailyStreaks(plays: readonly PlaySummary[], today: CalendarDate) {
  return streaksOver(
    plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate),
    today,
  );
}

export type Stats = ReturnType<typeof createStats>;
