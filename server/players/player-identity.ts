import type { CalendarDate } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import { legacyCookieMigration, legacyPlayerId, type StoredPlayers } from "./legacy-cookies";
import { playerTimeZone, playerToday } from "./local-date";
import { PLAYER_COOKIE, playerCookie, readPlayerId } from "./player-cookie";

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
export function createPlayerIdentity(storedPlayers: StoredPlayers) {
  return {
    async identify(request: Request, now: Date, { renew = false } = {}): Promise<PlayerIdentity> {
      const cookiePlayerId = readPlayerId(request, PLAYER_COOKIE);
      const playerId =
        (await legacyPlayerId(request, cookiePlayerId, storedPlayers)) ?? cookiePlayerId ?? newUlid(now.getTime());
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
