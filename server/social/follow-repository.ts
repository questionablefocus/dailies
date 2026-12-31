/** The most people an account follows, and the most followers a code can bring it (the user's numbers, 2026-12-31). */
export const MOST_FOLLOWING = 100;
const MOST_FOLLOWERS = 500;

/** Someone an account follows, as its lists show them. */
export interface FollowedPerson {
  publicId: string;
  displayName: string;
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
     * Follows whoever has `code`, in one statement, unless it's the follower themself, the follower follows the most
     * they can or the followed has the most followers a code can bring. Then reads who has the code and whether the
     * follower follows them now. D1 runs one statement at a time, so two follows at once can't get past a cap.
     */
    async followByCode(followerId: string, code: string, now: string) {
      const [inserted, found] = await db.batch<{ display_name: string; follows: number }>([
        db
          .prepare(
            `INSERT INTO follows (follower_account_id, followed_account_id, created_at)
             SELECT ?1, followed.account_id, ?3 FROM friend_profiles AS followed
             WHERE followed.friend_code = ?2 AND followed.account_id <> ?1
               AND (SELECT COUNT(*) FROM follows WHERE follower_account_id = ?1) < ${MOST_FOLLOWING}
               AND (SELECT COUNT(*) FROM follows WHERE followed_account_id = followed.account_id) < ${MOST_FOLLOWERS}
             ON CONFLICT DO NOTHING`,
          )
          .bind(followerId, code, now),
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
      return {
        followedNow: (inserted?.meta.changes ?? 0) > 0,
        alreadyFollowed: person ? person.follows === 1 : false,
        displayName: person?.display_name,
      };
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
