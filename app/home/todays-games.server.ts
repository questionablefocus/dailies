import { type Game, games } from "../../games/catalog";
import type { PlayerContext } from "../../server/api/player-request";
import type { Services } from "../../server/services";
import type { PlayOfPuzzle } from "../components/play-status";

export interface TodaysGame {
  slug: Game["slug"];
  name: string;
  tagline: string;
  /** Today's puzzle, or null when none has been published for the player's today. */
  puzzle: { number: number; date: string } | null;
  play: PlayOfPuzzle | null;
  currentStreak: number;
}

/** Every game with its puzzle for the player's today, how far they've got with it and their current streak. */
export async function loadTodaysGames(services: Services, player: PlayerContext): Promise<TodaysGame[]> {
  const stats = await services.stats.forPlayer(player.playerId, player.today);
  return Promise.all(
    games.map(async (game): Promise<TodaysGame> => {
      const { puzzle, play } = await todaysPuzzleAndPlay(game, services, player);
      const currentStreak = stats.find((gameStats) => gameStats.game === game.slug)?.currentStreak ?? 0;
      return { slug: game.slug, name: game.name, tagline: game.tagline, puzzle, play, currentStreak };
    }),
  );
}

async function todaysPuzzleAndPlay(game: Game, services: Services, player: PlayerContext) {
  const puzzle = await services.puzzles.find(game.slug, player.today);
  if (!puzzle) return { puzzle: null, play: null };
  const play = await services.plays.find(player.playerId, puzzle.id);
  return {
    puzzle: { number: puzzle.number, date: puzzle.date },
    play: play ? { status: play.status, outcome: play.outcome } : null,
  };
}
