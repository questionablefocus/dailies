import { gameRules, type GameSlug, games } from "../../games/catalog";
import type { Plays, PlaySummaryOf } from "../plays/plays";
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
      return Promise.all(games.map(({ slug }) => playerGameStats(slug, playerId, today)));
    },

    /** The player's current daily streak in one game, worked out from their plays of it. */
    currentStreak(
      playsOfGame: readonly { puzzleDate: CalendarDate; onTheDay: boolean }[],
      today: CalendarDate,
    ): number {
      return dailyStreaks(playsOfGame, today).current;
    },

    /** Everyone's stats for one puzzle. */
    forPuzzle<G extends GameSlug>(puzzle: { id: string; game: G }): Promise<{ [K in G]: PuzzleStatsOf<K> }[G]> {
      return puzzleStats(puzzle, plays);
    },
  };

  async function playerGameStats<G extends GameSlug>(
    game: G,
    playerId: string,
    today: CalendarDate,
  ): Promise<{ [K in G]: PlayerGameStatsOf<K> }[G]> {
    const playsOfGame = await plays.listByPlayer(playerId, game);
    const streak = dailyStreaks(playsOfGame, today);
    const tagged: { game: G } = { game };
    const everyGameHas: StatsEveryGameHas = {
      puzzlesPlayed: playsOfGame.length,
      currentStreak: streak.current,
      bestStreak: streak.best,
    };
    const gameSpecific: GamePlayerStats<G> = statsFor(game).playerStats(playsOfGame, today);
    return { ...tagged, ...everyGameHas, ...gameSpecific };
  }
}

async function puzzleStats<G extends GameSlug>(
  puzzle: { id: string; game: G },
  plays: Plays,
): Promise<{ [K in G]: PuzzleStatsOf<K> }[G]> {
  const puzzlePlays: PlaySummaryOf<G>[] = await plays.listByPuzzle(puzzle);
  const rules = gameRules[puzzle.game];
  const tagged: { game: G } = { game: puzzle.game };
  const everyGameHas: PuzzleStatsEveryGameHas = {
    players: puzzlePlays.length,
    completions: puzzlePlays.filter((play) => rules.countsTowardStreak(play.outcome)).length,
  };
  const gameSpecific: GamePuzzleStats<G> = statsFor(puzzle.game).puzzleStats(puzzlePlays);
  return { ...tagged, ...everyGameHas, ...gameSpecific };
}

/** Runs of consecutive puzzle dates whose play counted toward the streak on the day. */
function dailyStreaks(plays: readonly { puzzleDate: CalendarDate; onTheDay: boolean }[], today: CalendarDate) {
  return streaksOver(
    plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate),
    today,
  );
}

export type Stats = ReturnType<typeof createStats>;
