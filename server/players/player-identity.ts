import type { CalendarDate } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import { legacyCookieMigration, legacyPlayerId, type PlayerLookups } from "./legacy-cookies";
import { playerTimeZone, playerToday } from "./local-date";
import { PLAYER_COOKIE, playerCookie, readPlayerId } from "./player-cookie";

/**
 * A request and the account signed in for it (from the root middleware's session), if any: a signed-in request plays
 * as the account's player.
 */
export interface PlayerRequest {
  request: Request;
  accountId: string | undefined;
}

export interface PlayerContext {
  playerId: string;
  /** The player's local date. */
  today: CalendarDate;
}

export interface PlayerIdentity {
  player: PlayerContext;
  /** `Set-Cookie` values to send with the response. */
  setCookies: string[];
}

/**
 * Identifies the player behind a request from their cookies, without writing anything. A visitor without a valid
 * identity cookie is given a new identity; the player is only stored when they first save.
 */
export function createPlayerIdentity(lookups: PlayerLookups) {
  return {
    async identify(request: Request, now: Date, { renew = false } = {}): Promise<PlayerIdentity> {
      const cookiePlayerId = readPlayerId(request, PLAYER_COOKIE);
      const playerId =
        (await legacyPlayerId(request, cookiePlayerId, lookups)) ?? cookiePlayerId ?? newUlid(now.getTime());
      const cookieHoldsAnotherIdentity = playerId !== cookiePlayerId;
      return {
        player: { playerId, today: playerToday(playerTimeZone(request), now) },
        setCookies: [
          ...(renew || cookieHoldsAnotherIdentity ? [playerCookie(playerId)] : []),
          ...legacyCookieMigration(request),
        ],
      };
    },
  };
}
