import { checkDisplayName } from "./display-name";
import { createFollowRepository, type FollowedPerson, MOST_FOLLOWING } from "./follow-repository";
import { newFriendCode, newPublicId, readTypedCode } from "./friend-codes";
import { createProfileRepository, type FriendProfile } from "./profile-repository";

export type { FollowedPerson, FriendProfile };

/** What following by code answers: a note for the page, and whether it's a problem to fix. */
export interface FollowAnswer {
  message: string;
  isProblem: boolean;
}

/** The answer for a code nobody has, and for any other code that doesn't follow, so no answer says a code exists. */
const NOBODY_WITH_THAT_CODE = "Couldn't follow anyone with that code. Check it with your friend.";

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
  const follows = createFollowRepository(db);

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

    countFollowing(accountId: string): Promise<number> {
      return follows.countFollowing(accountId);
    },

    following(accountId: string): Promise<FollowedPerson[]> {
      return follows.following(accountId);
    },

    /**
     * Follows whoever has the code typed (PLAN.md §1.9). The follower's own count is checked before the code is looked
     * up, so the answer at the cap says nothing about the code; a code nobody has, and one whose owner has the most
     * followers, answer alike.
     */
    async followByCode(accountId: string, typedCode: string, now: Date): Promise<FollowAnswer> {
      if (typedCode.trim() === "") return problem("Type your friend's code.");
      const code = readTypedCode(typedCode);
      if (code === undefined) return problem(NOBODY_WITH_THAT_CODE);
      const [profile, count] = await Promise.all([profiles.find(accountId), follows.countFollowing(accountId)]);
      if (!profile) return problem("Choose your name before following anyone.");
      if (count >= MOST_FOLLOWING) {
        return problem(`You follow ${MOST_FOLLOWING} people, the most you can. Unfollow someone to add another.`);
      }
      if (code === profile.friendCode) return note("That's your code. Share it so friends can follow you.");
      const followed = await follows.followByCode(accountId, code, now.toISOString());
      if (followed.followedNow) return note(`You're following ${followed.displayName}.`);
      if (followed.alreadyFollowed) return note(`You already follow ${followed.displayName}.`);
      return problem(NOBODY_WITH_THAT_CODE);
    },

    /** Stops following someone by their public ID, and returns their name, or undefined if the account didn't follow them. */
    unfollow(accountId: string, publicId: string): Promise<string | undefined> {
      return follows.unfollow(accountId, publicId);
    },
  };
}

function note(message: string): FollowAnswer {
  return { message, isProblem: false };
}

function problem(message: string): FollowAnswer {
  return { message, isProblem: true };
}
