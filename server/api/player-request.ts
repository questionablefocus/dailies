import type { PlayerContext, PlayerRequest } from "../players/player-identity";

export type { PlayerRequest };
import type { Services } from "../services";

/** The player behind a request, for React Router loaders. Send `headers` with the response. */
export async function recognisePlayer(
  playerRequest: PlayerRequest,
  services: Services,
  now: Date,
): Promise<{ player: PlayerContext; headers: Headers }> {
  const { player, setCookies } = await services.players.identify(playerRequest, now);
  const headers = new Headers();
  for (const cookie of setCookies) headers.append("Set-Cookie", cookie);
  return { player, headers };
}

/** Responds on behalf of the player behind a request, with their identity cookies (reissued when `renew`). */
export async function respondToPlayer(
  playerRequest: PlayerRequest,
  services: Services,
  now: Date,
  respond: (player: PlayerContext) => Promise<Response>,
  { renew = false } = {},
): Promise<Response> {
  const { player, setCookies } = await services.players.identify(playerRequest, now, { renew });
  const response = await respond(player);
  for (const cookie of setCookies) response.headers.append("Set-Cookie", cookie);
  return response;
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
