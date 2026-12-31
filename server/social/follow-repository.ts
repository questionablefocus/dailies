/** Someone an account follows, as its lists show them. */
export interface FollowedPerson {
  publicId: string;
  displayName: string;
}

/** The caps a follow is decided under (Social's policy, PLAN.md §1.5). */
export interface FollowCaps {
  mostFollowing: number;
  mostFollowers: number;
}

/** What one follow by code did: followed the person with it, found them already followed, or followed nobody. */
export type FollowByCode = { outcome: "followed" | "already-following"; displayName: string } | { outcome: "nobody" };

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
     * Follows whoever has `code`, in one statement from both profiles (so an account that has left Friends can't
     * follow), unless it's the follower themself or a cap is reached. Then reads who has the code and whether the
     * follower follows them now. D1 runs one statement at a time, so two follows at once can't get past a cap.
     */
    async followByCode(followerId: string, code: string, now: string, caps: FollowCaps): Promise<FollowByCode> {
      const [inserted, found] = await db.batch<{ display_name: string; follows: number }>([
        db
          .prepare(
            `INSERT INTO follows (follower_account_id, followed_account_id, created_at)
             SELECT follower.account_id, followed.account_id, ?3
             FROM friend_profiles AS follower, friend_profiles AS followed
             WHERE follower.account_id = ?1 AND followed.friend_code = ?2
               AND followed.account_id <> follower.account_id
               AND (SELECT COUNT(*) FROM follows WHERE follower_account_id = ?1) < ?4
               AND (SELECT COUNT(*) FROM follows WHERE followed_account_id = followed.account_id) < ?5
             ON CONFLICT DO NOTHING`,
          )
          .bind(followerId, code, now, caps.mostFollowing, caps.mostFollowers),
        db
          .prepare(
            `SELECT display_name, EXISTS (
               SELECT 1 FROM follows WHERE follower_account_id = ?1 AND followed_account_id = account_id
             ) AS follows
             FROM friend_profiles WHERE friend_code = ?2`,
          )
          .bind(followerId, code),
      ]);
      const person = found?.results[0];
      if (!person || person.follows !== 1) return { outcome: "nobody" };
      const followedNow = (inserted?.meta.changes ?? 0) > 0;
      return { outcome: followedNow ? "followed" : "already-following", displayName: person.display_name };
    },

    /** The people an account follows, by name. */
    async following(accountId: string): Promise<FollowedPerson[]> {
      const { results } = await db
        .prepare(
          `SELECT followed.public_id, followed.display_name FROM follows
           JOIN friend_profiles AS followed ON followed.account_id = follows.followed_account_id
           WHERE follows.follower_account_id = ?`,
        )
        .bind(accountId)
        .all<{ public_id: string; display_name: string }>();
      return results
        .map((row) => ({ publicId: row.public_id, displayName: row.display_name }))
        .toSorted((a, b) => a.displayName.localeCompare(b.displayName));
    },

    /** Stops following the person with `publicId`, and returns their name, or undefined if the account didn't follow them. */
    async unfollow(followerId: string, publicId: string): Promise<string | undefined> {
      const [found] = await db.batch<{ display_name: string }>([
        db
          .prepare(
            `SELECT followed.display_name FROM follows
             JOIN friend_profiles AS followed ON followed.account_id = follows.followed_account_id
             WHERE follows.follower_account_id = ?1 AND followed.public_id = ?2`,
          )
          .bind(followerId, publicId),
        db
          .prepare(
            `DELETE FROM follows WHERE follower_account_id = ?1
             AND followed_account_id = (SELECT account_id FROM friend_profiles WHERE public_id = ?2)`,
          )
          .bind(followerId, publicId),
      ]);
      return found?.results[0]?.display_name;
    },
  };
}
