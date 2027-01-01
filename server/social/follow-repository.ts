/** Someone an account follows, as its lists show them. */
export interface FollowedPerson {
  publicId: string;
  displayName: string;
}

/**
 * Someone an account follows, with their account ID: for reading their plays on the server, never for a page. The
 * person is held, not extended, so a list of these can't pass for a page's `FollowedPerson[]`.
 */
export interface FollowedAccount {
  accountId: string;
  person: FollowedPerson;
}

/** Someone who follows an account, as its followers list shows them: whether it follows them back too. */
export interface Follower extends FollowedPerson {
  followedBack: boolean;
}

/** One page of an account's followers, newest first, and whether there are older ones. */
export interface FollowersPage {
  people: Follower[];
  more: boolean;
}

/** The caps a follow is decided under (Social's policy, PLAN.md §1.5). */
export interface FollowCaps {
  mostFollowing: number;
  /** Followers a code can bring someone who doesn't follow the follower. */
  mostFollowers: number;
  /** Followers anyone can have, follow backs included, which only following and unfollowing in turn can reach. */
  mostFollowersEver: number;
}

/** Whom a follow is for: whoever has a code, or someone who follows the follower (a follow back), by public ID. */
export type FollowTarget = { by: "code"; code: string } | { by: "follower"; publicId: string };

/**
 * What one follow did: followed them, found them followed already, was refused by a cap (they exist, and for a follow
 * back they follow you), or found nobody to follow (no one with the code, or no follower with the ID).
 */
export type Follow =
  | { outcome: "followed" | "already-following" | "refused"; displayName: string }
  | { outcome: "nobody" };

/** Someone who stopped following the account: whether it follows them, and how many followers it has now. */
export interface RemovedFollower {
  displayName: string;
  youFollowThem: boolean;
  followersNow: number;
}

export function createFollowRepository(db: D1Database) {
  return {
    async countFollowing(accountId: string): Promise<number> {
      const row = await db
        .prepare("SELECT COUNT(*) AS count FROM follows WHERE follower_account_id = ?")
        .bind(accountId)
        .first<{ count: number }>();
      return row?.count ?? 0;
    },

    /**
     * Follows the target in one statement from both profiles (so an account that has left Friends can't follow),
     * never the follower themself, never with a block either way, and under every cap: the follower's own; for
     * someone who follows the follower, the ceiling on anyone's followers; for anyone else (by code only), the
     * followers a code can bring. Then reads whether the target follows the follower and whether the follower follows
     * them now. D1 runs one statement at a time, so two follows at once can't get past a cap or a block.
     */
    async follow(followerId: string, target: FollowTarget, now: string, caps: FollowCaps): Promise<Follow> {
      const targetColumn = target.by === "code" ? "friend_code" : "public_id";
      const targetValue = target.by === "code" ? target.code : target.publicId;
      const followsYou = `EXISTS (SELECT 1 FROM follows WHERE follower_account_id = followed.account_id AND followed_account_id = ?1)`;
      const theirFollowers = `(SELECT COUNT(*) FROM follows WHERE followed_account_id = followed.account_id)`;
      const [inserted, found] = await db.batch<{ display_name: string; follows_you: number; followed: number }>([
        db
          .prepare(
            `INSERT INTO follows (follower_account_id, followed_account_id, created_at)
             SELECT follower.account_id, followed.account_id, ?3
             FROM friend_profiles AS follower, friend_profiles AS followed
             WHERE follower.account_id = ?1 AND followed.${targetColumn} = ?2
               AND followed.account_id <> follower.account_id
               AND (SELECT COUNT(*) FROM follows WHERE follower_account_id = ?1) < ?4
               AND NOT EXISTS (
                 SELECT 1 FROM blocks
                 WHERE (blocker_account_id = follower.account_id AND blocked_account_id = followed.account_id)
                    OR (blocker_account_id = followed.account_id AND blocked_account_id = follower.account_id)
               )
               AND CASE WHEN ${followsYou} THEN ${theirFollowers} < ?5
                        WHEN ?6 = 'code' THEN ${theirFollowers} < ?7
                        ELSE 0 END
             ON CONFLICT DO NOTHING`,
          )
          .bind(
            followerId,
            targetValue,
            now,
            caps.mostFollowing,
            caps.mostFollowersEver,
            target.by,
            caps.mostFollowers,
          ),
        db
          .prepare(
            `SELECT followed.display_name, ${followsYou} AS follows_you, EXISTS (
               SELECT 1 FROM follows WHERE follower_account_id = ?1 AND followed_account_id = followed.account_id
             ) AS followed
             FROM friend_profiles AS followed WHERE followed.${targetColumn} = ?2 AND followed.account_id <> ?1`,
          )
          .bind(followerId, targetValue),
      ]);
      const person = found?.results[0];
      if (!person || (target.by === "follower" && person.follows_you !== 1)) return { outcome: "nobody" };
      const displayName = person.display_name;
      if ((inserted?.meta.changes ?? 0) > 0) return { outcome: "followed", displayName };
      return { outcome: person.followed === 1 ? "already-following" : "refused", displayName };
    },

    /** The people an account follows, by name. */
    async following(accountId: string): Promise<FollowedAccount[]> {
      const { results } = await db
        .prepare(
          `SELECT followed.account_id, followed.public_id, followed.display_name FROM follows
           JOIN friend_profiles AS followed ON followed.account_id = follows.followed_account_id
           WHERE follows.follower_account_id = ?`,
        )
        .bind(accountId)
        .all<{ account_id: string; public_id: string; display_name: string }>();
      return results
        .map((row) => ({
          accountId: row.account_id,
          person: { publicId: row.public_id, displayName: row.display_name },
        }))
        .toSorted((a, b) => a.person.displayName.localeCompare(b.person.displayName));
    },

    /**
     * One page of an account's followers, newest first. The page is picked from the followers index alone, then only
     * its people are looked up, so a later page reads about its own size plus the index rows it skips.
     */
    async followers(accountId: string, page: number, pageSize: number): Promise<FollowersPage> {
      const { results } = await db
        .prepare(
          `SELECT follower.public_id, follower.display_name, mine.followed_account_id IS NOT NULL AS followed_back
           FROM (
             SELECT follower_account_id, created_at FROM follows WHERE followed_account_id = ?1
             ORDER BY created_at DESC, follower_account_id DESC LIMIT ?2 OFFSET ?3
           ) AS theirs
           JOIN friend_profiles AS follower ON follower.account_id = theirs.follower_account_id
           LEFT JOIN follows AS mine
             ON mine.follower_account_id = ?1 AND mine.followed_account_id = theirs.follower_account_id
           ORDER BY theirs.created_at DESC, theirs.follower_account_id DESC`,
        )
        .bind(accountId, pageSize + 1, (page - 1) * pageSize)
        .all<{ public_id: string; display_name: string; followed_back: number }>();
      const people = results.slice(0, pageSize).map((row) => ({
        publicId: row.public_id,
        displayName: row.display_name,
        followedBack: row.followed_back === 1,
      }));
      return { people, more: results.length > pageSize };
    },

    /** Stops following the person with `publicId`, and returns their name, or undefined if the account didn't follow them. */
    async unfollow(accountId: string, publicId: string): Promise<string | undefined> {
      const [found] = await db.batch<{ display_name: string }>([
        db
          .prepare(
            `SELECT them.display_name FROM follows JOIN friend_profiles AS them ON them.account_id = follows.followed_account_id
             WHERE follows.follower_account_id = ?1 AND them.public_id = ?2`,
          )
          .bind(accountId, publicId),
        db
          .prepare(
            `DELETE FROM follows WHERE follower_account_id = ?1
             AND followed_account_id = (SELECT account_id FROM friend_profiles WHERE public_id = ?2)`,
          )
          .bind(accountId, publicId),
      ]);
      return found?.results[0]?.display_name;
    },

    /**
     * Stops the person with `publicId` following the account. Returns their name, whether the account follows them,
     * and how many followers it has now, or undefined if they didn't follow it.
     */
    async removeFollower(accountId: string, publicId: string): Promise<RemovedFollower | undefined> {
      const [found] = await db.batch<{ display_name: string; you_follow_them: number; followers_now: number }>([
        db
          .prepare(
            `SELECT them.display_name,
               EXISTS (SELECT 1 FROM follows WHERE follower_account_id = ?1 AND followed_account_id = them.account_id)
                 AS you_follow_them,
               (SELECT COUNT(*) FROM follows WHERE followed_account_id = ?1) - 1 AS followers_now
             FROM follows JOIN friend_profiles AS them ON them.account_id = follows.follower_account_id
             WHERE follows.followed_account_id = ?1 AND them.public_id = ?2`,
          )
          .bind(accountId, publicId),
        db
          .prepare(
            `DELETE FROM follows WHERE followed_account_id = ?1
             AND follower_account_id = (SELECT account_id FROM friend_profiles WHERE public_id = ?2)`,
          )
          .bind(accountId, publicId),
      ]);
      const them = found?.results[0];
      if (!them) return undefined;
      return {
        displayName: them.display_name,
        youFollowThem: them.you_follow_them === 1,
        followersNow: them.followers_now,
      };
    },
  };
}
