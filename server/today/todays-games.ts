import { gameBySlug, type GameSlug, games } from "../../games/catalog";
import type { PlayerContext } from "../players/player-identity";
import type { PlaySummaryOf, StreakPlay } from "../plays/plays";
import { type PuzzleWithPlay, withPlays } from "../puzzles-with-plays";
import type { PublishedPuzzleSummary } from "../puzzles/puzzle-catalog";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";

export interface TodaysGameOf<G extends GameSlug> {
  slug: G;
  name: string;
  tagline: string;
  /** The player's today, and its puzzle once published (the newest entry of `recent`). */
  today: { date: CalendarDate; puzzle: PuzzleWithPlay<G> | null };
  /** Published puzzles in the free window, newest (today's) first. */
  recent: PuzzleWithPlay<G>[];
  currentStreak: number;
}

/** One of the games in `G` with today's puzzle and the player's plays, discriminated by `slug`. */
export type TodaysGameFor<G extends GameSlug> = { [K in G]: TodaysGameOf<K> }[G];

export type TodaysGame = TodaysGameFor<GameSlug>;

/**
 * Each game with its puzzle for the player's today, the last week of puzzles, how far they've got with each, and
 * their current daily streak. Used by `GET /api/v1/games` and the home page, which repair the player's standings from
 * the plays that did their puzzles on their day.
 */
export async function todaysGames(services: Services, player: PlayerContext): Promise<TodaysGame[]> {
  const freeWindow = services.access.freeWindow(player.today);
  const [publishedByGame, recentPlaysByGame, streakPlaysByGame] = await Promise.all([
    services.puzzles.listAllPublished(freeWindow.from, freeWindow.to),
    services.plays.listByPlayerSince(player.playerId, freeWindow.from),
    services.stats.withStandingsRepaired(
      player.playerId,
      () => services.plays.listStreakPlays(player.playerId),
      new Date(),
    ),
  ]);
  return games.map((game) =>
    todaysGame(
      game.slug,
      publishedByGame[game.slug],
      recentPlaysByGame[game.slug],
      streakPlaysByGame[game.slug],
      services,
      player,
    ),
  );
}

function todaysGame<G extends GameSlug>(
  slug: G,
  published: readonly PublishedPuzzleSummary[],
  recentPlays: readonly PlaySummaryOf<G>[],
  streakPlays: readonly StreakPlay[],
  services: Services,
  player: PlayerContext,
): TodaysGameFor<G> {
  const recent = withPlays(published, recentPlays);
  const { name, tagline } = gameBySlug[slug];
  const game: TodaysGameOf<G> = {
    slug,
    name,
    tagline,
    today: { date: player.today, puzzle: recent[0]?.date === player.today ? recent[0] : null },
    recent,
    currentStreak: services.stats.currentStreak(streakPlays, player.today),
  };
  return game;
}
