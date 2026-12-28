import { TIME_ZONE_COOKIE, playerToday } from "../players/local-date";
import { PLAYER_COOKIE, playerCookie, readCookie } from "../players/player-cookie";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";

export interface PlayerContext {
  playerId: string;
  /** The player's local date. */
  today: CalendarDate;
}

/**
 * Recognises (or starts) the player behind a request. Send `headers` with the response: they (re)issue the
 * player's identity cookie. React Router loaders and actions use this directly; API handlers use `respondToPlayer`.
 */
export async function recognisePlayer(
  request: Request,
  services: Services,
  now: Date,
): Promise<{ player: PlayerContext; headers: Headers }> {
  const { playerId, renewIdentity } = await services.players.recognise(readCookie(request, PLAYER_COOKIE), now);
  const headers = new Headers();
  if (renewIdentity) headers.append("Set-Cookie", playerCookie(playerId));
  return { player: { playerId, today: playerToday(readCookie(request, TIME_ZONE_COOKIE), now) }, headers };
}

/** Responds on behalf of the player behind a request, (re)issuing their identity cookie when needed. */
export async function respondToPlayer(
  request: Request,
  services: Services,
  now: Date,
  respond: (player: PlayerContext) => Promise<Response>,
): Promise<Response> {
  const { player, headers } = await recognisePlayer(request, services, now);
  const response = await respond(player);
  for (const cookie of headers.getSetCookie()) response.headers.append("Set-Cookie", cookie);
  return response;
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
