import type { PlayerLookups } from "./legacy-cookies";
import { PLAYER_COOKIE, readPlayerId } from "./player-cookie";
import { createPlayerIdentity } from "./player-identity";
import { createPlayerRepository } from "./player-repository";

/**
 * Players application service: anonymous player identities. Asks the Plays service whether a player has played,
 * to recognise players from before the __Host- cookie.
 */
export function createPlayers(db: D1Database, { hasPlayedBefore }: Pick<PlayerLookups, "hasPlayedBefore">) {
  const repository = createPlayerRepository(db);
  const { identify } = createPlayerIdentity({ isStored: repository.isStored, hasPlayedBefore });

  return {
    identify,

    /**
     * The player ID the request's identity cookie claims, read without looking anything up, or undefined when it has
     * none. For counting requests per player before any D1 work; `identify` decides who the player is.
     */
    claimedPlayerId(request: Request): string | undefined {
      return readPlayerId(request, PLAYER_COOKIE);
    },

    /**
     * Whether the player has saved before (players are stored on their first save) and, if so, whether a save already
     * noted today (UTC), in which case `ensureStored` would change nothing.
     */
    async storage(playerId: string, now: Date): Promise<PlayerStorage> {
      const lastSeenAt = await repository.lastSeenAt(playerId);
      if (lastSeenAt === undefined) return "not_stored";
      return calendarDay(lastSeenAt) >= calendarDay(now.toISOString()) ? "seen_today" : "seen_before_today";
    },

    /** Stores the player on their first save, and notes the day of later ones. Safe to call on every save. */
    async ensureStored(playerId: string, now: Date): Promise<void> {
      await repository.store(playerId, now.toISOString());
    },
  };
}

export type Players = ReturnType<typeof createPlayers>;

export type PlayerStorage = "not_stored" | "seen_today" | "seen_before_today";

/** The UTC day of an ISO timestamp, as `ensureStored` compares days. */
function calendarDay(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10);
}
