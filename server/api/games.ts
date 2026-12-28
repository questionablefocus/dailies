import { type Game, games } from "../../games/catalog";
import type { Services } from "../services";
import { json, type PlayerContext, respondToPlayer } from "./player-request";

/** `GET /api/v1/games`: the game catalog with a summary of each game's puzzle for the player's today. */
export function listGames(request: Request, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    const summaries = await Promise.all(games.map((game) => summariseGame(game, player, services)));
    return json({ games: summaries });
  });
}

async function summariseGame(game: Game, player: PlayerContext, services: Services) {
  const puzzle = await services.puzzles.find(game.slug, player.today);
  const access = await services.access.toPuzzle(player.playerId, player.today, player.today);
  return {
    slug: game.slug,
    name: game.name,
    tagline: game.tagline,
    today: { date: player.today, number: puzzle?.number ?? null, available: puzzle !== undefined && access === "open" },
  };
}
