import { gameBySlug, type GameSlug, games } from "../../games/catalog";
import type { OutcomeOf } from "../../games/rules";
import type { PlayerContext } from "../players/player-identity";
import type { PlayStatus } from "../plays/play-repository";
import type { Services } from "../services";
import type { CalendarDate, DateRange } from "../shared/calendar-date";

/** How far a player has got with a puzzle of game `G`: finished or not, from the game's rules, and its outcome. */
export interface PlaySoFar<G extends GameSlug> {
  status: PlayStatus;
  outcome: OutcomeOf<G>;
}

/** A published puzzle and the player's play of it, if any. */
export interface PuzzleWithPlay<G extends GameSlug> {
  date: CalendarDate;
  number: number;
  play: PlaySoFar<G> | null;
}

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
 * their current daily streak. Used by `GET /api/v1/games` and the home page.
 */
export function todaysGames(services: Services, player: PlayerContext): Promise<TodaysGame[]> {
  const freeWindow = services.access.freeWindow(player.today);
  return Promise.all(games.map((game) => todaysGame(game.slug, freeWindow, services, player)));
}

async function todaysGame<G extends GameSlug>(
  slug: G,
  freeWindow: DateRange,
  services: Services,
  player: PlayerContext,
): Promise<TodaysGameFor<G>> {
  const [published, plays] = await Promise.all([
    services.puzzles.listPublished(slug, freeWindow.from, freeWindow.to),
    // The streak needs only plays that counted on the day, and the list only the free window's: archive plays outside
    // it are never read, so the home page's reads don't grow with them.
    services.plays.listOnTheDayOrBetween(player.playerId, slug, freeWindow),
  ]);
  const playsByDate = new Map(plays.map((play) => [play.puzzleDate, play]));
  const recent: PuzzleWithPlay<G>[] = published.toReversed().map(({ date, number }) => {
    const play = playsByDate.get(date);
    return { date, number, play: play ? { status: play.status, outcome: play.outcome } : null };
  });
  const { name, tagline } = gameBySlug[slug];
  const game: TodaysGameOf<G> = {
    slug,
    name,
    tagline,
    today: { date: player.today, puzzle: recent[0]?.date === player.today ? recent[0] : null },
    recent,
    currentStreak: services.stats.currentStreak(plays, player.today),
  };
  return game;
}
