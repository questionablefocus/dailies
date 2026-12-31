import { checkDisplayName } from "./display-name";
import {
  createFollowRepository,
  type FollowCaps,
  type FollowedPerson,
  type Follower,
  type FollowersPage,
} from "./follow-repository";
import { newFriendCode, newPublicId, readTypedCode } from "./friend-codes";
import { createProfileRepository, type FriendProfile } from "./profile-repository";

export type { FollowedPerson, Follower, FriendProfile };

/** How many followers a page of the followers list shows. */
const FOLLOWERS_PAGE_SIZE = 100;

/** What a change in Friends answers: a note for the page, and whether it's a problem to fix. */
export interface FollowAnswer {
  message: string;
  isProblem: boolean;
}

/** What following by code did, with what the page needs to show it: the follower's profile and how many they follow. */
export type FollowResult =
  | { kind: "not-started" }
  | { kind: "answered"; profile: FriendProfile; following: number; answer: FollowAnswer };

/**
 * What following back or removing a follower did: answered, or found nobody following the account with that ID, or
 * an account that hasn't started Friends.
 */
export type FollowerChange =
  | { kind: "answered"; answer: FollowAnswer }
  | { kind: "not-a-follower" }
  | { kind: "not-started" };

/** One page of the account's followers, and which page it is, once a page past the last there can be is pulled back. */
export type FollowersPageShown = FollowersPage & { page: number };

/**
 * The most people an account follows, and the most followers a code can bring it (the user's numbers, 2026-12-31).
 * Follow backs aren't held back by the 500, so followers can pass it, but never 600: only following and unfollowing in
 * turn reaches that, and a follow back there is refused (decided by the user on #104).
 */
const CAPS: FollowCaps = { mostFollowing: 100, mostFollowers: 500, mostFollowersEver: 600 };

/** The answer for an ID that names nobody who follows, or is followed by, the account, so it says nothing more. */
export const NOT_IN_YOUR_LIST: FollowAnswer = problem("That person isn't in your list.");

const AT_THE_CAP = `You follow ${CAPS.mostFollowing} people, the most you can. Unfollow someone to add another.`;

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
    ): Promise<{ problem: string } | { profile: FriendProfile; following: number }> {
      const check = checkDisplayName(typedName);
      if (!check.ok) return { problem: check.problem };
      // An account that started already (another tab) may follow people by now.
      const [profile, following] = await Promise.all([
        insertProfile(accountId, check.name, now),
        follows.countFollowing(accountId),
      ]);
      return { profile, following };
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
    async followByCode(accountId: string, typedCode: string, now: Date): Promise<FollowResult> {
      const [profile, following] = await Promise.all([profiles.find(accountId), follows.countFollowing(accountId)]);
      if (!profile) return { kind: "not-started" };
      const answered = (answer: FollowAnswer, followingNow = following): FollowResult => ({
        kind: "answered",
        profile,
        following: followingNow,
        answer,
      });
      const typed = readTypedCode(typedCode);
      if (typed.kind === "empty") return answered(problem("Type your friend's code."));
      if (typed.kind === "not-a-code") return answered(problem(NOBODY_WITH_THAT_CODE));
      if (following >= CAPS.mostFollowing) {
        return answered(problem(AT_THE_CAP));
      }
      if (typed.code === profile.friendCode) {
        return answered(note("That's your code. Share it so friends can follow you."));
      }
      const followed = await follows.follow(accountId, { by: "code", code: typed.code }, now.toISOString(), CAPS);
      switch (followed.outcome) {
        case "followed":
          return answered(note(`You're following ${followed.displayName}.`), following + 1);
        case "already-following":
          return answered(note(`You already follow ${followed.displayName}.`));
        case "refused":
        case "nobody":
          return answered(problem(NOBODY_WITH_THAT_CODE));
      }
    },

    /**
     * One page of the account's followers, newest first, each saying whether the account follows them back. A page
     * past the last one anyone can have is the last.
     */
    async followers(accountId: string, page: number): Promise<FollowersPageShown> {
      const lastPage = Math.ceil(CAPS.mostFollowersEver / FOLLOWERS_PAGE_SIZE);
      const pageShown = Math.min(page, lastPage);
      return { page: pageShown, ...(await follows.followers(accountId, pageShown, FOLLOWERS_PAGE_SIZE)) };
    },

    /**
     * Follows back someone who follows the account (no one else). It isn't held back by their 500 followers, only by
     * the account's own 100 and the ceiling of 600 that only following and unfollowing in turn can reach.
     */
    async followBack(accountId: string, publicId: string, now: Date): Promise<FollowerChange> {
      const [profile, following] = await Promise.all([profiles.find(accountId), follows.countFollowing(accountId)]);
      if (!profile) return { kind: "not-started" };
      if (following >= CAPS.mostFollowing) return answeredChange(problem(AT_THE_CAP));
      const followed = await follows.follow(accountId, { by: "follower", publicId }, now.toISOString(), CAPS);
      switch (followed.outcome) {
        case "followed":
          return answeredChange(note(`You're following ${followed.displayName}.`));
        case "already-following":
          return answeredChange(note(`You already follow ${followed.displayName}.`));
        case "refused":
          return answeredChange(problem(`Couldn't follow ${followed.displayName} back right now.`));
        case "nobody":
          return { kind: "not-a-follower" };
      }
    },

    /**
     * Stops someone following the account; nobody is told. The answer says how they can follow again: from their
     * Followers page if the account follows them, otherwise with its code.
     */
    async removeFollower(accountId: string, publicId: string): Promise<FollowerChange> {
      const [profile, removed] = await Promise.all([
        profiles.find(accountId),
        follows.endFollow(accountId, publicId, "follower"),
      ]);
      if (!profile) return { kind: "not-started" };
      if (!removed) return { kind: "not-a-follower" };
      const { displayName, youFollowThem } = removed;
      return answeredChange(
        note(
          youFollowThem
            ? `${displayName} can follow you back from their Followers page.`
            : `${displayName} can follow you again with your code.`,
        ),
      );
    },

    /** Stops following someone by their public ID, and returns their name, or undefined if the account didn't follow them. */
    async unfollow(accountId: string, publicId: string): Promise<string | undefined> {
      return (await follows.endFollow(accountId, publicId, "following"))?.displayName;
    },
  };

  /** Stores a profile with a new random code and public ID, or finds the one the account has already. */
  async function insertProfile(accountId: string, displayName: string, now: Date): Promise<FriendProfile> {
    const codesRetiredSince = new Date(now.getTime() - RETIRED_CODE_DAYS * DAY_MS).toISOString();
    for (let attempt = 1; attempt <= CODE_TRIES; attempt++) {
      // oxlint-disable-next-line no-await-in-loop -- each try is only needed if the one before drew a code in use
      const profile = await profiles.insertOrFindExisting(
        {
          accountId,
          publicId: newPublicId(),
          friendCode: newFriendCode(),
          displayName,
          createdAt: now.toISOString(),
        },
        { codesRetiredSince },
      );
      if (profile) return profile;
    }
    throw new Error(`No free friend code in ${CODE_TRIES} tries`);
  }
}

function answeredChange(answer: FollowAnswer): FollowerChange {
  return { kind: "answered", answer };
}

function note(message: string): FollowAnswer {
  return { message, isProblem: false };
}

function problem(message: string): FollowAnswer {
  return { message, isProblem: true };
}
