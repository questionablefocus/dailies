/** Someone the account has blocked, as its Blocked list shows them: by name, or null if they've since left Friends. */
export interface BlockedPerson {
  publicId: string;
  displayName: string | null;
}

/** What blocking did: blocked them, found the account at its cap, or found nobody in its lists with that ID. */
export type Block = { outcome: "blocked" | "at-the-cap"; displayName: string } | { outcome: "not-in-your-lists" };

export function createBlockRepository(db: D1Database) {
  return {
    /**
     * Blocks someone who follows the account or whom it follows, in one batch: the block's insert, refused at
     * `mostBlocks`, then the deletes of both follows, which run only if the block is there.
     */
    async block(accountId: string, publicId: string, now: string, mostBlocks: number): Promise<Block> {
      const them = "(SELECT account_id FROM friend_profiles WHERE public_id = ?2)";
      const [found, inserted] = await db.batch<{ display_name: string }>([
        db
          .prepare(
            `SELECT display_name FROM friend_profiles AS them WHERE public_id = ?2 AND account_id <> ?1 AND (
               EXISTS (SELECT 1 FROM follows WHERE follower_account_id = ?1 AND followed_account_id = them.account_id)
               OR EXISTS (SELECT 1 FROM follows WHERE follower_account_id = them.account_id AND followed_account_id = ?1)
             )`,
          )
          .bind(accountId, publicId),
        db
          .prepare(
            `INSERT INTO blocks (blocker_account_id, blocked_account_id, blocked_public_id, created_at)
             SELECT ?1, them.account_id, them.public_id, ?3 FROM friend_profiles AS them
             WHERE them.public_id = ?2 AND them.account_id <> ?1
               AND (EXISTS (SELECT 1 FROM follows WHERE follower_account_id = ?1 AND followed_account_id = them.account_id)
                 OR EXISTS (SELECT 1 FROM follows WHERE follower_account_id = them.account_id AND followed_account_id = ?1))
               AND (SELECT COUNT(*) FROM blocks WHERE blocker_account_id = ?1) < ?4
             ON CONFLICT DO NOTHING`,
          )
          .bind(accountId, publicId, now, mostBlocks),
        db
          .prepare(
            `DELETE FROM follows
             WHERE ((follower_account_id = ?1 AND followed_account_id = ${them})
                 OR (follower_account_id = ${them} AND followed_account_id = ?1))
               AND EXISTS (SELECT 1 FROM blocks WHERE blocker_account_id = ?1 AND blocked_account_id = ${them})`,
          )
          .bind(accountId, publicId),
      ]);
      const person = found?.results[0];
      if (!person) return { outcome: "not-in-your-lists" };
      const blocked = (inserted?.meta.changes ?? 0) > 0;
      return { outcome: blocked ? "blocked" : "at-the-cap", displayName: person.display_name };
    },

    /** The people the account has blocked, newest first, under their names now (null once they've left Friends). */
    async blocked(accountId: string): Promise<BlockedPerson[]> {
      const { results } = await db
        .prepare(
          `SELECT blocks.blocked_public_id, them.display_name FROM blocks
           LEFT JOIN friend_profiles AS them ON them.account_id = blocks.blocked_account_id
           WHERE blocks.blocker_account_id = ? ORDER BY blocks.created_at DESC`,
        )
        .bind(accountId)
        .all<{ blocked_public_id: string; display_name: string | null }>();
      return results.map((row) => ({ publicId: row.blocked_public_id, displayName: row.display_name }));
    },

    /**
     * Ends a block, by the public ID stored with it, bringing back no follow. Returns whom it was for (null for
     * someone who has left), or undefined if the account had no such block.
     */
    async unblock(accountId: string, publicId: string): Promise<{ displayName: string | null } | undefined> {
      const [found] = await db.batch<{ display_name: string | null }>([
        db
          .prepare(
            `SELECT them.display_name FROM blocks
             LEFT JOIN friend_profiles AS them ON them.account_id = blocks.blocked_account_id
             WHERE blocks.blocker_account_id = ?1 AND blocks.blocked_public_id = ?2`,
          )
          .bind(accountId, publicId),
        db
          .prepare("DELETE FROM blocks WHERE blocker_account_id = ?1 AND blocked_public_id = ?2")
          .bind(accountId, publicId),
      ]);
      const row = found?.results[0];
      return row && { displayName: row.display_name };
    },
  };
}
