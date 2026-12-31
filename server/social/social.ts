import { checkDisplayName } from "./display-name";
import { newFriendCode, newPublicId } from "./friend-codes";
import { createProfileRepository, type FriendProfile } from "./profile-repository";

export type { FriendProfile };

/** How many random codes starting Friends tries before giving up: a clash is about 1 in 33.5 million per profile. */
const CODE_TRIES = 5;

/** How long a code given up stays out of use: longer than a stale link or screenshot is likely to be used. */
const RETIRED_CODE_DAYS = 365;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Social application service: who is in Friends, by the auth service's account ID only (PLAN.md §1.5 "Social"). Reads
 * no other context. Names are checked here, so no caller can store one that breaks the rules.
 */
export function createSocial(db: D1Database) {
  const profiles = createProfileRepository(db);

  return {
    /** The account's profile, or null if it hasn't started Friends. */
    profileOf(accountId: string): Promise<FriendProfile | null> {
      return profiles.find(accountId);
    },

    /**
     * Starts Friends for the account with the name typed, once it passes the name rules, with a new random code and
     * public ID. An account that has started already keeps its profile, name and all. Answers why a name was refused.
     */
    async startFriends(
      accountId: string,
      typedName: string,
      now: Date,
    ): Promise<{ problem: string } | { profile: FriendProfile }> {
      const check = checkDisplayName(typedName);
      if (!check.ok) return { problem: check.problem };
      const codesRetiredSince = new Date(now.getTime() - RETIRED_CODE_DAYS * DAY_MS).toISOString();
      for (let attempt = 1; attempt <= CODE_TRIES; attempt++) {
        // oxlint-disable-next-line no-await-in-loop -- each try is only needed if the one before drew a code in use
        const profile = await profiles.insertOrFindExisting(
          {
            accountId,
            publicId: newPublicId(),
            friendCode: newFriendCode(),
            displayName: check.name,
            createdAt: now.toISOString(),
          },
          { codesRetiredSince },
        );
        if (profile) return { profile };
      }
      throw new Error(`No free friend code in ${CODE_TRIES} tries`);
    },
  };
}
