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

export interface TodaysGameOf<G extends GameSlug> {
  slug: G;
  name: string;
  tagline: string;
  /** The puzzle for the player's today: `number` is null until it's published. */
  today: { date: CalendarDate; number: number | null; available: boolean; play: PlaySoFar<G> | null };
  currentStreak: number;
}

export type TodaysGame = { [G in GameSlug]: TodaysGameOf<G> }[GameSlug];

/**
 * Each game with its puzzle for the player's today, how far they've got with it and their current daily streak.
 * Used by `GET /api/v1/games` and the home page.
 */
export function todaysGames(services: Services, player: PlayerContext): Promise<TodaysGame[]> {
  return Promise.all(games.map((game) => todaysGame(game, services, player)));
}

async function todaysGame(game: Game, services: Services, player: PlayerContext): Promise<TodaysGame> {
  const [puzzle, access, plays] = await Promise.all([
    services.puzzles.find(game.slug, player.today),
    services.access.toPuzzle(player.playerId, player.today, player.today),
    services.plays.listByPlayer(player.playerId, game.slug),
  ]);
  const todaysPlay = plays.find((play) => play.puzzleDate === player.today);
  // A play's outcome was written by its own game's rules, so it is that game's outcome.
  return {
    slug: game.slug,
    name: game.name,
    tagline: game.tagline,
    today: {
      date: player.today,
      number: puzzle?.number ?? null,
      available: puzzle !== undefined && access === "open",
      play: todaysPlay ? { status: todaysPlay.status, outcome: todaysPlay.outcome } : null,
    },
    currentStreak: services.stats.currentStreak(plays, player.today),
  } as TodaysGame;
}
