import { isUlid, newUlid } from "../shared/ulid";
import { createPlayerRepository } from "./player-repository";

export interface RecognisedPlayer {
  playerId: string;
  /** True when the player is new or was seen on an earlier day, so their identity cookie should be (re)issued. */
  renewIdentity: boolean;
}

/** Players application service: anonymous player identities. */
export function createPlayers(db: D1Database) {
  const repository = createPlayerRepository(db);

  async function startNewPlayer(now: Date): Promise<RecognisedPlayer> {
    const player = { id: newUlid(now.getTime()), createdAt: now.toISOString(), lastSeenAt: now.toISOString() };
    await repository.insert(player);
    return { playerId: player.id, renewIdentity: true };
  }

  return {
    /** Recognises the player behind an identity (from their cookie), or starts a new player if there is none. */
    async recognise(claimedPlayerId: string | undefined, now: Date): Promise<RecognisedPlayer> {
      const player = claimedPlayerId && isUlid(claimedPlayerId) ? await repository.find(claimedPlayerId) : undefined;
      if (!player) return startNewPlayer(now);

      const seenEarlierDay = player.lastSeenAt.slice(0, 10) < now.toISOString().slice(0, 10);
      if (seenEarlierDay) await repository.updateLastSeen(player.id, now.toISOString());
      return { playerId: player.id, renewIdentity: seenEarlierDay };
    },
  };
}

export type Players = ReturnType<typeof createPlayers>;
