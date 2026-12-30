export function createPlayerRepository(db: D1Database) {
  return {
    async isStored(id: string): Promise<boolean> {
      return (await db.prepare("SELECT 1 FROM players WHERE id = ?").bind(id).first()) !== null;
    },

    /** When the player was last seen, as an ISO timestamp, or undefined if they aren't stored. */
    async lastSeenAt(id: string): Promise<string | undefined> {
      const row = await db
        .prepare("SELECT last_seen_at FROM players WHERE id = ?")
        .bind(id)
        .first<{ last_seen_at: string }>();
      return row?.last_seen_at;
    },

    /** Inserts the player, or moves a stored player's `last_seen_at` to `seenAt` when that's a later day. */
    async store(id: string, seenAt: string): Promise<void> {
      await db
        .prepare(
          `INSERT INTO players (id, created_at, last_seen_at) VALUES (?1, ?2, ?2)
           ON CONFLICT (id) DO UPDATE SET last_seen_at = excluded.last_seen_at
           WHERE substr(players.last_seen_at, 1, 10) < substr(excluded.last_seen_at, 1, 10)`,
        )
        .bind(id, seenAt)
        .run();
    },
  };
}
