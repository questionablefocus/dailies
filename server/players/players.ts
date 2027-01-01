import { createAccountRepository } from "./account-repository";
import type { PlayerLookups } from "./legacy-cookies";
import { PLAYER_COOKIE, readPlayerId } from "./player-cookie";
import { createPlayerIdentity, type PlayerIdentity, type PlayerRequest } from "./player-identity";
import { createPlayerRepository } from "./player-repository";

/** What Players asks of the Plays service. */
export interface PlaysForPlayers extends Pick<PlayerLookups, "hasPlayedBefore"> {
  /** Gives one player's plays to another (an account's player taking over a player it claimed). */
  adoptPlays(fromPlayerId: string, intoPlayerId: string): Promise<void>;
}

/**
 * The player a signed-in account plays as on every device, worked out from its account ID. Anonymous players are
 * ULIDs, and only a ULID is ever read from a cookie, so no cookie can name an account's player.
 */
export function accountPlayerId(accountId: string): string {
  return `${ACCOUNT_PLAYER_PREFIX}${accountId}`;
}

/** Whether a player is a signed-in account's (made by `accountPlayerId`), not a device's anonymous player. */
export function isAccountPlayerId(playerId: string): boolean {
  return playerId.startsWith(ACCOUNT_PLAYER_PREFIX);
}

const ACCOUNT_PLAYER_PREFIX = "account:";

/**
 * Players application service: anonymous player identities, and the accounts that claim them. A device signed in to an
 * account plays as the account's player; signed out, as the anonymous player its cookie names. Asks the Plays service
 * whether a player has played, to recognise players from before the __Host- cookie, and to move a claimed player's
 * plays to the account.
 */
export function createPlayers(db: D1Database, { hasPlayedBefore, adoptPlays }: PlaysForPlayers) {
  const repository = createPlayerRepository(db);
  const accounts = createAccountRepository(db);
  const device = createPlayerIdentity({ isStored: repository.isStored, hasPlayedBefore });

  return {
    /**
     * Identifies the player behind a request without writing anything: the signed-in account's player, or the
     * device's anonymous player (a new one, for a visitor without an identity cookie). `setCookies` keep the device's
     * identity cookie, signed in or not.
     */
    async identify({ request, accountId }: PlayerRequest, now: Date, { renew = false } = {}): Promise<PlayerIdentity> {
      const identity = await device.identify(request, now, { renew });
      if (accountId === undefined) return identity;
      return { ...identity, player: { ...identity.player, playerId: accountPlayerId(accountId) } };
    },

    /**
     * Claims the device's anonymous player for the account that just signed in, unless another account owns it, and
     * has the account's player take over its plays. Safe to repeat: a player the account already owns hands over
     * anything left.
     */
    async claimOnSignIn(request: Request, accountId: string, now: Date): Promise<void> {
      const devicePlayerId = readPlayerId(request, PLAYER_COOKIE);
      if (devicePlayerId === undefined) return;
      const owner = await accounts.claim(devicePlayerId, accountId, now.toISOString());
      if (owner === accountId) await adoptPlays(devicePlayerId, accountPlayerId(accountId));
    },

    /**
     * The player to count a request against, worked out without looking anything up: the signed-in account's player,
     * or the one the identity cookie names (undefined without one). For rate limits before any D1 work; `identify`
     * decides who the player is.
     */
    rateLimitedPlayerId({ request, accountId }: PlayerRequest): string | undefined {
      return accountId === undefined ? readPlayerId(request, PLAYER_COOKIE) : accountPlayerId(accountId);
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
