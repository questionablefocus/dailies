import { createBlockRepository, type StoredBlock } from "./block-repository";
import { checkDisplayName } from "./display-name";
import {
  createFollowRepository,
  type FollowCaps,
  type FollowedAccount,
  type FollowedPerson,
  type Follower,
  type FollowersPage,
} from "./follow-repository";
import { newFriendCode, newPublicId, readTypedCode } from "./friend-codes";
import { createProfileRepository, type FriendProfile } from "./profile-repository";

export type { FollowedAccount, FollowedPerson, Follower, FriendProfile };

/** Someone the account has blocked, as its Blocked list shows them: by their name now, or that they've left. */
export interface BlockedPerson {
  publicId: string;
  displayName: string;
}

/** What starting Friends did: started (or found the account's profile), or refused the name, or a start too soon. */
export type StartResult =
  | { kind: "started"; profile: FriendProfile }
  | { kind: "refused-name"; problem: string }
  | { kind: "left-too-recently"; answer: ChangeAnswer };

/** What leaving Friends did: left, or found no profile to leave. */
export type LeaveResult = { kind: "left"; answer: ChangeAnswer } | { kind: "not-started" };

/** The most people an account can block. */
const MOST_BLOCKS = 100;

/** How many followers a page of the followers list shows. */
const FOLLOWERS_PAGE_SIZE = 100;

/** What a change in Friends answers: a note for the page, and whether it's a problem to fix. */
export interface ChangeAnswer {
  message: string;
  isProblem: boolean;
}

/** What following by code did, with the follower's profile for the page that shows it. */
export type FollowResult = { kind: "not-started" } | { kind: "answered"; profile: FriendProfile; answer: ChangeAnswer };

/**
 * What a change on one of the Friends lists did (follow back, remove, unfollow, block): answered, or found nobody in
 * the list with that ID, or an account that hasn't started Friends.
 */
export type FriendsListChange =
  | { kind: "answered"; answer: ChangeAnswer }
  | { kind: "not-in-your-list" }
  | { kind: "not-started" };

/**
 * What a change in settings did (rename, New code, unblock): the profile as it is now and the answer, or the profile
 * and nobody blocked with that ID, or no profile.
 */
export type SettingsChange =
  | { kind: "answered"; profile: FriendProfile; answer: ChangeAnswer }
  | { kind: "not-in-your-list"; profile: FriendProfile }
  | { kind: "not-started" };

/** How the Blocked list, and an unblock's answer, name someone who has left Friends since being blocked. */
const SOMEONE_WHO_LEFT = "Someone who left Friends";

/** Someone blocked as the Blocked list names them: by their name now, or that they've left Friends. */
function shownBlock({ publicId, displayName }: StoredBlock): BlockedPerson {
  return { publicId, displayName: displayName ?? SOMEONE_WHO_LEFT };
}

/** One page of the account's followers, and which page it is, once a page past the last there can be is pulled back. */
export type FollowersPageShown = FollowersPage & { page: number };

/**
 * The most people an account follows, and the most followers a code can bring it (the user's numbers, 2026-12-31).
 * Follow backs aren't held back by the 500, so followers can pass it, but never 600: only following and unfollowing in
 * turn reaches that, and a follow back there is refused (decided by the user on #104).
 */
export const FOLLOW_CAPS: FollowCaps = { mostFollowing: 100, mostFollowers: 500, mostFollowersEver: 600 };

/** The answer for an ID that names nobody who follows, or is followed by, the account, so it says nothing more. */
export const NOT_IN_YOUR_LIST: ChangeAnswer = problem("That person isn't in your list.");

const AT_THE_CAP = `You follow ${FOLLOW_CAPS.mostFollowing} people, the most you can. Unfollow someone to add another.`;

/**
 * What a follow that can't follow anyone says, by how the code came: typed, or in an invite link. A code nobody has and
 * any other code that doesn't follow (retired, blocked, or its owner full) answer alike, so no answer says a code
 * exists.
 */
const NOBODY_FOLLOWED = {
  code: "Couldn't follow anyone with that code. Check it with your friend.",
  link: "Couldn't follow anyone with this link. Ask your friend for a new one.",
} as const;

/** What a follow with no code at all says, by how it came: a link with none in it is a dead link like any other. */
const NO_CODE: Record<keyof typeof NOBODY_FOLLOWED, string> = {
  code: "Type your friend's code.",
  link: NOBODY_FOLLOWED.link,
};

/** How many random codes starting Friends tries before giving up: a clash is about 1 in 33.5 million per profile. */
const CODE_TRIES = 5;

/** How long a code given up stays out of use: longer than a stale link or screenshot is likely to be used. */
const RETIRED_CODE_DAYS = 365;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const LEFT_TOO_RECENTLY = "You left Friends less than a day ago. You can start again a day after leaving.";
const NEW_CODE_ONCE_AN_HOUR = "You can get a new code once an hour. Try again later.";

/** After giving a code up, how long until the account may give up another (New code), or start Friends again. */
const NEW_CODE_AFTER_MS = HOUR_MS;
const START_AGAIN_AFTER_MS = DAY_MS;

/**
 * Social application service: who is in Friends, by the auth service's account ID only (PLAN.md §1.5 "Social"). Reads
 * no other context. Names are checked here, so no caller can store one that breaks the rules.
 */
export function createSocial(db: D1Database) {
  const profiles = createProfileRepository(db);
  const follows = createFollowRepository(db);
  const blocks = createBlockRepository(db);

  return {
    /** The account's profile, or null if it hasn't started Friends. */
    profileOf(accountId: string): Promise<FriendProfile | null> {
      return profiles.find(accountId);
    },

    /**
     * Starts Friends for the account with the name typed, once it passes the name rules, with a new random code and
     * public ID. An account that has started already keeps its profile, name and all. Answers why a name was refused.
     */
    async startFriends(accountId: string, typedName: string, now: Date): Promise<StartResult> {
      const check = checkDisplayName(typedName);
      if (!check.ok) return { kind: "refused-name", problem: check.problem };
      // An account that started already (another tab) keeps its profile, and may follow people by now.
      const [existing, lastRetiredAt] = await Promise.all([
        profiles.find(accountId),
        profiles.lastRetiredAt(accountId),
      ]);
      if (existing) return { kind: "started", profile: existing };
      const leftTooRecently: StartResult = { kind: "left-too-recently", answer: problem(LEFT_TOO_RECENTLY) };
      if (isWithin(lastRetiredAt, START_AGAIN_AFTER_MS, now)) return leftTooRecently;
      const profile = await insertProfile(accountId, check.name, now);
      return profile === "left-too-recently" ? leftTooRecently : { kind: "started", profile };
    },

    /** The people the account follows, by name, as its pages show them. */
    async following(accountId: string): Promise<FollowedPerson[]> {
      return (await follows.following(accountId)).map(({ person }) => person);
    },

    /**
     * The people the account follows, with their account IDs, for the Friends read model to find their plays. The
     * account IDs never reach a page or an answer.
     */
    followedAccounts(accountId: string): Promise<FollowedAccount[]> {
      return follows.following(accountId);
    },

    /**
     * Follows whoever has the code typed, or the code an invite link carries (`via: "link"`) (PLAN.md §1.9). The
     * follower's own count is checked before the code is looked up, so the answer at the cap says nothing about the
     * code; a code nobody has, and one whose owner has the most followers, answer alike, as the code came.
     */
    async followByCode(
      accountId: string,
      typedCode: string,
      now: Date,
      { via = "code" }: { via?: keyof typeof NOBODY_FOLLOWED } = {},
    ): Promise<FollowResult> {
      const nobody = NOBODY_FOLLOWED[via];
      const [profile, following] = await Promise.all([profiles.find(accountId), follows.countFollowing(accountId)]);
      if (!profile) return { kind: "not-started" };
      const answered = (answer: ChangeAnswer): FollowResult => ({ kind: "answered", profile, answer });
      const typed = readTypedCode(typedCode);
      if (typed.kind === "empty") return answered(problem(NO_CODE[via]));
      if (typed.kind === "not-a-code") return answered(problem(nobody));
      if (following >= FOLLOW_CAPS.mostFollowing) {
        return answered(problem(AT_THE_CAP));
      }
      if (typed.code === profile.friendCode) {
        return answered(note("That's your code. Share it so friends can follow you."));
      }
      const followed = await follows.follow(
        accountId,
        { by: "code", code: typed.code },
        now.toISOString(),
        FOLLOW_CAPS,
      );
      switch (followed.outcome) {
        case "followed":
          return answered(note(`You're following ${followed.displayName}.`));
        case "already-following":
          return answered(note(`You already follow ${followed.displayName}.`));
        case "refused":
        case "nobody":
          return answered(problem(nobody));
      }
    },

    /**
     * One page of the account's followers, newest first, each saying whether the account follows them back. A page
     * past the last one anyone can have is the last.
     */
    async followers(accountId: string, page: number): Promise<FollowersPageShown> {
      const lastPage = Math.ceil(FOLLOW_CAPS.mostFollowersEver / FOLLOWERS_PAGE_SIZE);
      const pageShown = Math.min(page, lastPage);
      return { page: pageShown, ...(await follows.followers(accountId, pageShown, FOLLOWERS_PAGE_SIZE)) };
    },

    /**
     * Follows back someone who follows the account (no one else). It isn't held back by their 500 followers, only by
     * the account's own 100 and the ceiling of 600 that only following and unfollowing in turn can reach.
     */
    async followBack(accountId: string, publicId: string, now: Date): Promise<FriendsListChange> {
      const [profile, following] = await Promise.all([profiles.find(accountId), follows.countFollowing(accountId)]);
      if (!profile) return { kind: "not-started" };
      if (following >= FOLLOW_CAPS.mostFollowing) return answeredListChange(problem(AT_THE_CAP));
      const followed = await follows.follow(accountId, { by: "follower", publicId }, now.toISOString(), FOLLOW_CAPS);
      switch (followed.outcome) {
        case "followed":
          return answeredListChange(note(`You're following ${followed.displayName}.`));
        case "already-following":
          return answeredListChange(note(`You already follow ${followed.displayName}.`));
        case "refused":
          return answeredListChange(problem(`Couldn't follow ${followed.displayName} back right now.`));
        case "nobody":
          return { kind: "not-in-your-list" };
      }
    },

    /**
     * Stops someone following the account; nobody is told. The answer says how they can follow again, if they can, and
     * how to stop that: from their Followers page if the account follows them (Block, from Following, stops it), or
     * else with its code (New code stops it; if they follow again, Block is there), unless it has 500 followers or
     * more now, when a code brings it no more.
     */
    async removeFollower(accountId: string, publicId: string): Promise<FriendsListChange> {
      const [profile, removed] = await Promise.all([
        profiles.find(accountId),
        follows.removeFollower(accountId, publicId),
      ]);
      if (!profile) return { kind: "not-started" };
      if (!removed) return { kind: "not-in-your-list" };
      const { displayName, youFollowThem, followersNow } = removed;
      if (youFollowThem) {
        return answeredListChange(
          note(`${displayName} can follow you back from their Followers page. To stop that, block them.`),
        );
      }
      if (followersNow >= FOLLOW_CAPS.mostFollowers) {
        return answeredListChange(note(`${displayName} no longer follows you.`));
      }
      return answeredListChange(
        note(
          `${displayName} can follow you again with your code, unless you get a new one. If they do, you can block them.`,
        ),
      );
    },

    /**
     * Blocks someone who follows the account or whom it follows (no one else), at most `MOST_BLOCKS` people: neither can
     * follow the other while the block stands, and the follows either way go. Nobody is told.
     */
    async block(accountId: string, publicId: string, now: Date): Promise<FriendsListChange> {
      const [profile, blocked] = await Promise.all([
        profiles.find(accountId),
        blocks.block(accountId, publicId, now.toISOString(), MOST_BLOCKS),
      ]);
      if (!profile) return { kind: "not-started" };
      switch (blocked.outcome) {
        case "blocked":
          return answeredListChange(
            note(`You blocked ${blocked.displayName}. Neither of you can follow the other now.`),
          );
        case "at-the-cap":
          return answeredListChange(
            problem(`You've blocked ${MOST_BLOCKS} people, the most you can. Unblock someone first.`),
          );
        case "not-in-your-lists":
          return { kind: "not-in-your-list" };
      }
    },

    async blocked(accountId: string): Promise<BlockedPerson[]> {
      return (await blocks.blocked(accountId)).map(shownBlock);
    },

    /** Ends a block by its stored public ID; no follow comes back. */
    async unblock(accountId: string, publicId: string): Promise<SettingsChange> {
      const [profile, unblocked] = await Promise.all([profiles.find(accountId), blocks.unblock(accountId, publicId)]);
      if (!profile) return { kind: "not-started" };
      if (!unblocked) return { kind: "not-in-your-list", profile };
      return { kind: "answered", profile, answer: note(`${shownBlock(unblocked).displayName} is unblocked.`) };
    },

    /** Stops following someone by their public ID. */
    async unfollow(accountId: string, publicId: string): Promise<FriendsListChange> {
      const [profile, name] = await Promise.all([profiles.find(accountId), follows.unfollow(accountId, publicId)]);
      if (!profile) return { kind: "not-started" };
      if (name === undefined) return { kind: "not-in-your-list" };
      return answeredListChange(note(`You no longer follow ${name}.`));
    },

    /** Gives the account a new name, once it passes the name rules. */
    async rename(accountId: string, typedName: string): Promise<SettingsChange> {
      const check = checkDisplayName(typedName);
      if (!check.ok) {
        const profile = await profiles.find(accountId);
        return profile ? { kind: "answered", profile, answer: problem(check.problem) } : { kind: "not-started" };
      }
      const profile = await profiles.rename(accountId, check.name);
      if (!profile) return { kind: "not-started" };
      return { kind: "answered", profile, answer: note(`Friends see you as ${profile.displayName} now.`) };
    },

    /**
     * Gives the account a new random code, retiring the old one for a year, at most once an hour (counted in D1 per
     * account, through the codes it gave up, inside the statement that swaps). People who follow it keep following it.
     */
    async newCode(accountId: string, now: Date): Promise<SettingsChange> {
      const [profile, lastRetiredAt] = await Promise.all([profiles.find(accountId), profiles.lastRetiredAt(accountId)]);
      if (!profile) return { kind: "not-started" };
      const tooSoon: SettingsChange = { kind: "answered", profile, answer: problem(NEW_CODE_ONCE_AN_HOUR) };
      if (isWithin(lastRetiredAt, NEW_CODE_AFTER_MS, now)) return tooSoon;
      const retiredSince = {
        codesRetiredSince: codesRetiredSince(now),
        accountRetiredSince: ago(NEW_CODE_AFTER_MS, now),
      };
      for (let attempt = 1; attempt <= CODE_TRIES; attempt++) {
        const codes = { oldCode: profile.friendCode, newCode: newFriendCode() };
        // oxlint-disable-next-line no-await-in-loop -- each try is only needed if the one before drew a code in use
        const replaced = await profiles.replaceCode(accountId, codes, now.toISOString(), retiredSince);
        if (!replaced) return { kind: "not-started" };
        if (replaced.friendCode !== profile.friendCode) {
          return {
            kind: "answered",
            profile: replaced,
            answer: note("Your new code is ready. Your old code no longer works."),
          };
        }
        // oxlint-disable-next-line no-await-in-loop -- only after a swap that didn't happen: another tab's New code?
        if (isWithin(await profiles.lastRetiredAt(accountId), NEW_CODE_AFTER_MS, now)) return tooSoon;
      }
      throw new Error(`No free friend code in ${CODE_TRIES} tries`);
    },

    /**
     * Leaves Friends: the account's code is retired, and its follows either way, the blocks it made and its profile
     * deleted, at once and without notice; blocks others made of it stay. It can start again a day later, with a new
     * code and public ID.
     */
    async leave(accountId: string, now: Date): Promise<LeaveResult> {
      if (!(await profiles.leave(accountId, now.toISOString()))) return { kind: "not-started" };
      return { kind: "left", answer: note("You've left Friends. You can start again a day from now.") };
    },
  };

  /**
   * Stores a profile with a new random code and public ID, or finds the one the account has already, unless the
   * account gave a code up within the day (it left): the statement that inserts checks that itself.
   */
  async function insertProfile(
    accountId: string,
    displayName: string,
    now: Date,
  ): Promise<FriendProfile | "left-too-recently"> {
    const retiredSince = {
      codesRetiredSince: codesRetiredSince(now),
      accountRetiredSince: ago(START_AGAIN_AFTER_MS, now),
    };
    for (let attempt = 1; attempt <= CODE_TRIES; attempt++) {
      const profile = {
        accountId,
        publicId: newPublicId(),
        friendCode: newFriendCode(),
        displayName,
        createdAt: now.toISOString(),
      };
      // oxlint-disable-next-line no-await-in-loop -- each try is only needed if the one before drew a code in use
      const stored = await profiles.insertOrFindExisting(profile, retiredSince);
      if (stored) return stored;
      // oxlint-disable-next-line no-await-in-loop -- only after an insert that didn't happen: a leave in another tab?
      if (isWithin(await profiles.lastRetiredAt(accountId), START_AGAIN_AFTER_MS, now)) return "left-too-recently";
    }
    throw new Error(`No free friend code in ${CODE_TRIES} tries`);
  }
}

/** A code given up after this instant is still out of use. */
function codesRetiredSince(now: Date): string {
  return new Date(now.getTime() - RETIRED_CODE_DAYS * DAY_MS).toISOString();
}

/** The instant `ms` before `now`, as `retired_at` is written. */
function ago(ms: number, now: Date): string {
  return new Date(now.getTime() - ms).toISOString();
}

/** Whether `instant` (an ISO timestamp, or null for never) is less than `ms` before `now`. */
function isWithin(instant: string | null, ms: number, now: Date): boolean {
  return instant !== null && now.getTime() - new Date(instant).getTime() < ms;
}

function answeredListChange(answer: ChangeAnswer): FriendsListChange {
  return { kind: "answered", answer };
}

function note(message: string): ChangeAnswer {
  return { message, isProblem: false };
}

function problem(message: string): ChangeAnswer {
  return { message, isProblem: true };
}

/** The Social application service. */
export type Social = ReturnType<typeof createSocial>;
