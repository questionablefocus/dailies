import type { Services } from "../services";
import { todaysGames } from "../today/todays-games";
import { json, type PlayerRequest, respondToPlayer } from "./player-request";

/** `GET /api/v1/games`: each game with the player's today's puzzle, how far they've got with it and their streak. */
export function listGames(playerRequest: PlayerRequest, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(playerRequest, services, now, async (player) =>
    json({ games: await todaysGames(services, player) }),
  );
}
