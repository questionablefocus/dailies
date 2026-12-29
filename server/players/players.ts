import { createPlayerIdentity } from "./player-identity";
import { createPlayerRepository } from "./player-repository";

/** Players application service: anonymous player identities. */
export function createPlayers(db: D1Database) {
  const repository = createPlayerRepository(db);
  const { identify } = createPlayerIdentity(repository);

  return {
    identify,

    /** Stores the player on their first save, and notes the day of later ones. Safe to call on every save. */
    async ensureStored(playerId: string, now: Date): Promise<void> {
      await repository.store(playerId, now.toISOString());
    },
  };
}

export type Players = ReturnType<typeof createPlayers>;
