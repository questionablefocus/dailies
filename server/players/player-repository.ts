export interface PlayerRecord {
  id: string;
  createdAt: string;
  lastSeenAt: string;
}

interface PlayerRow {
  id: string;
  created_at: string;
  last_seen_at: string;
}

export function createPlayerRepository(db: D1Database) {
  return {
    async find(id: string): Promise<PlayerRecord | undefined> {
      const row = await db
        .prepare("SELECT id, created_at, last_seen_at FROM players WHERE id = ?")
        .bind(id)
        .first<PlayerRow>();
      return row ? { id: row.id, createdAt: row.created_at, lastSeenAt: row.last_seen_at } : undefined;
    },

    async insert(player: PlayerRecord): Promise<void> {
      await db
        .prepare("INSERT INTO players (id, created_at, last_seen_at) VALUES (?, ?, ?)")
        .bind(player.id, player.createdAt, player.lastSeenAt)
        .run();
    },

    async updateLastSeen(id: string, lastSeenAt: string): Promise<void> {
      await db.prepare("UPDATE players SET last_seen_at = ? WHERE id = ?").bind(lastSeenAt, id).run();
    },
  };
}
