import { type GameSlug, games } from "../../games/catalog";
import type { Plays, PlaySummaryOf, StreakPlay } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { type GamePlayerStats, type GamePuzzleStats, statsFor } from "./game-stats";
import type { PuzzleStatsProjection } from "./puzzle-stats";
import { countIn, type PuzzleTally } from "./puzzle-tally";
import type { StandingsProjection } from "./standings";
import { currentStreakOver, streaksOver } from "./streaks";

interface StatsEveryGameHas {
  /** Puzzles the player has started, whenever they played them. */
  puzzlesPlayed: number;
  /** Consecutive puzzle dates whose play counted toward the streak on the day. */
  currentStreak: number;
  bestStreak: number;
}

export type PlayerGameStatsOf<G extends GameSlug> = { game: G } & StatsEveryGameHas & GamePlayerStats<G>;

/** A player's stats for one of the games in `G`, discriminated by `game`. */
export type PlayerGameStatsFor<G extends GameSlug> = { [K in G]: PlayerGameStatsOf<K> }[G];

export type PlayerGameStats = PlayerGameStatsFor<GameSlug>;

interface PuzzleStatsEveryGameHas {
  /** Players who started the puzzle. */
  players: number;
  /** Plays that did enough to count toward the streak. */
  completions: number;
}

export type PuzzleStatsOf<G extends GameSlug> = { game: G } & PuzzleStatsEveryGameHas & GamePuzzleStats<G>;

/** Everyone's stats for a puzzle of one of the games in `G`, discriminated by `game`. */
export type PuzzleStatsFor<G extends GameSlug> = { [K in G]: PuzzleStatsOf<K> }[G];

/**
 * Stats application service: read models over Plays. A player's stats are worked out from their plays when asked for;
 * a puzzle's come from its tally in the puzzle stats projection, and account players' standings from theirs.
 */
export function createStats(plays: Plays, puzzleStats: PuzzleStatsProjection, standings: StandingsProjection) {
  /** A read of the player's plays, with their standings repaired from it, as their home and stats pages read. */
  const readRepairingStandings = <PlaysByGame extends Record<GameSlug, readonly StreakPlay[]>>(
    playerId: string,
    readPlays: () => Promise<PlaysByGame>,
  ) => standings.withStandingsRepaired(playerId, readPlays, new Date());

  return {
    /** Some account players' standings for the Friends board (`StandingsProjection.standingsOf`). */
    standingsOf: standings.standingsOf,

    /**
     * The player's stats for every game, with streaks measured up to their local `today`, repairing their standings from
     * the plays it reads.
     */
    async forPlayer(playerId: string, today: CalendarDate): Promise<PlayerGameStats[]> {
      const playsByGame = await readRepairingStandings(playerId, () => plays.listAllByPlayer(playerId));
      return games.map(({ slug }) => playerGameStats(slug, playsByGame[slug], today));
    },

    /**
     * The player's current daily streak in each game, up to their local `today`, from every play that counted on its
     * day, repairing their standings from those plays (the home page and `GET /api/v1/games`).
     */
    async currentStreaks(playerId: string, today: CalendarDate): Promise<Record<GameSlug, number>> {
      const streakPlays = await readRepairingStandings(playerId, () => plays.listStreakPlays(playerId));
      return Object.fromEntries(
        games.map(({ slug }) => [slug, currentStreakOver(onTheDayDates(streakPlays[slug]), today)]),
      ) as Record<GameSlug, number>;
    },

    /** Everyone's stats for one puzzle. */
    async forPuzzle<G extends GameSlug>(puzzle: { id: string; game: G }): Promise<PuzzleStatsFor<G>> {
      const tally = await puzzleStats.tallyOf(puzzle, () => plays.listByPuzzle(puzzle));
      return puzzleStatsFrom(puzzle.game, tally);
    },
  };
}

function playerGameStats<G extends GameSlug>(
  game: G,
  playsOfGame: readonly PlaySummaryOf<G>[],
  today: CalendarDate,
): PlayerGameStatsFor<G> {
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

/** Everyone's stats for a puzzle of `game`, worked out from its tally. */
function puzzleStatsFrom<G extends GameSlug>(game: G, tally: PuzzleTally): PuzzleStatsFor<G> {
  const tagged: { game: G } = { game };
  const everyGameHas: PuzzleStatsEveryGameHas = {
    players: countIn(tally, "players"),
    completions: countIn(tally, "completions"),
  };
  const gameSpecific: GamePuzzleStats<G> = statsFor(game).puzzleStats(tally);
  return { ...tagged, ...everyGameHas, ...gameSpecific };
}

/** Runs of consecutive puzzle dates whose play counted toward the streak on the day. */
function dailyStreaks(plays: readonly StreakPlay[], today: CalendarDate) {
  return streaksOver(onTheDayDates(plays), today);
}

function onTheDayDates(plays: readonly StreakPlay[]): CalendarDate[] {
  return plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate);
}

export type Stats = ReturnType<typeof createStats>;
