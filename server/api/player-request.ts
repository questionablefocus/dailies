import type { PlayerContext } from "../players/player-identity";
import type { Services } from "../services";

/** The player behind a request, for React Router loaders. Send `headers` with the response. */
export async function recognisePlayer(
  request: Request,
  services: Services,
  now: Date,
  { renew = false } = {},
): Promise<{ player: PlayerContext; headers: Headers }> {
  const { player, setCookies } = await services.players.identify(request, now, { renew });
  const headers = new Headers();
  for (const cookie of setCookies) headers.append("Set-Cookie", cookie);
  return { player, headers };
}

/** Responds on behalf of the player behind a request, with their identity cookies. */
export async function respondToPlayer(
  request: Request,
  services: Services,
  now: Date,
  respond: (player: PlayerContext) => Promise<Response>,
  { renew = false } = {},
): Promise<Response> {
  const { player, headers } = await recognisePlayer(request, services, now, { renew });
  const response = await respond(player);
  for (const cookie of headers.getSetCookie()) response.headers.append("Set-Cookie", cookie);
  return response;
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
