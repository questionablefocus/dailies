import { TIME_ZONE_COOKIE, playerToday } from "../players/local-date";
import { PLAYER_COOKIE, playerCookie, readCookie } from "../players/player-cookie";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";

export interface PlayerContext {
  playerId: string;
  /** The player's local date. */
  today: CalendarDate;
}

/** Recognises (or starts) the player behind a request, responds for them, and (re)issues their identity cookie. */
export async function respondToPlayer(
  request: Request,
  services: Services,
  now: Date,
  respond: (player: PlayerContext) => Promise<Response>,
): Promise<Response> {
  const { playerId, renewIdentity } = await services.players.recognise(readCookie(request, PLAYER_COOKIE), now);
  const today = playerToday(readCookie(request, TIME_ZONE_COOKIE), now);
  const response = await respond({ playerId, today });
  if (renewIdentity) response.headers.append("Set-Cookie", playerCookie(playerId));
  return response;
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
