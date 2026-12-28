import { type Game, type GameSlug, games } from "../../games/catalog";
import type { GameOutcome } from "../../games/game-outcomes";
import type { PlayerContext } from "../api/player-request";
import type { PlaySummary } from "../plays/plays";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";

/** How far a player has got with a puzzle of game `G`. */
export interface PlaySoFar<G extends GameSlug> {
  status: PlaySummary["status"];
  outcome: GameOutcome<G>;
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
  /** The puzzle for the player's today: `number` is null until it's published. */
  today: { date: CalendarDate; number: number | null; available: boolean; play: PlaySoFar<G> | null };
  /** Published puzzles in the free window, newest (today's) first. */
  recent: PuzzleWithPlay<G>[];
  currentStreak: number;
}

export type TodaysGame = { [G in GameSlug]: TodaysGameOf<G> }[GameSlug];

/**
 * Each game with its puzzle for the player's today, the last week of puzzles, how far they've got with each, and
 * their current daily streak. Used by `GET /api/v1/games` and the home page.
 */
export function todaysGames(services: Services, player: PlayerContext): Promise<TodaysGame[]> {
  const window = services.access.freeWindow(player.today);
  return Promise.all(games.map((game) => todaysGame(game, window, services, player)));
}

async function todaysGame(
  game: Game,
  window: { from: CalendarDate; to: CalendarDate },
  services: Services,
  player: PlayerContext,
): Promise<TodaysGame> {
  const [published, plays] = await Promise.all([
    services.puzzles.listPublished(game.slug, window.from, window.to),
    services.plays.listByPlayer(player.playerId, game.slug),
  ]);
  const playsByDate = new Map(plays.map((play) => [play.puzzleDate, play]));
  const recent = published.toReversed().map(({ date, number }) => {
    const play = playsByDate.get(date);
    return { date, number, play: play ? { status: play.status, outcome: play.outcome } : null };
  });
  const todaysPuzzle = recent[0]?.date === player.today ? recent[0] : undefined;
  // A play's outcome was written by its own game's rules, so it is that game's outcome.
  return {
    slug: game.slug,
    name: game.name,
    tagline: game.tagline,
    today: {
      date: player.today,
      number: todaysPuzzle?.number ?? null,
      available: todaysPuzzle !== undefined,
      play: todaysPuzzle?.play ?? null,
    },
    recent,
    currentStreak: services.stats.currentStreak(plays, player.today),
  } as TodaysGame;
}
