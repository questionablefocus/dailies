import type { PlayerLookups } from "./legacy-cookies";
import { createPlayerIdentity } from "./player-identity";
import { createPlayerRepository } from "./player-repository";

/**
 * Players application service: anonymous player identities. Asks the Plays service whether a player has played,
 * to recognise players from before the __Host- cookie.
 */
export function createPlayers(db: D1Database, { hasPlays }: Pick<PlayerLookups, "hasPlays">) {
  const repository = createPlayerRepository(db);
  const { identify } = createPlayerIdentity({
    isStored: repository.isStored,
    isStoredBefore: repository.isStoredBefore,
    hasPlays,
  });

  return {
    identify,

    /** Stores the player on their first save, and notes the day of later ones. Safe to call on every save. */
    async ensureStored(playerId: string, now: Date): Promise<void> {
      await repository.store(playerId, now.toISOString());
    },
  };
}

export type Players = ReturnType<typeof createPlayers>;
