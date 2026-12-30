export function createAccountRepository(db: D1Database) {
  return {
    /**
     * Claims the player for the account unless an account owns it already, and returns the account that owns it now:
     * `accountId`, or the account that claimed it first.
     */
    async claim(playerId: string, accountId: string, claimedAt: string): Promise<string> {
      const [, owner] = await db.batch<{ account_id: string }>([
        db
          .prepare(
            "INSERT INTO account_players (player_id, account_id, claimed_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
          )
          .bind(playerId, accountId, claimedAt),
        db.prepare("SELECT account_id FROM account_players WHERE player_id = ?").bind(playerId),
      ]);
      const ownerId = owner?.results[0]?.account_id;
      if (ownerId === undefined) throw new Error("The player wasn't claimed");
      return ownerId;
    },
  };
}
