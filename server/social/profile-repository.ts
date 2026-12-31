/** Someone who has started Friends, as Social stores them. */
export interface FriendProfile {
  publicId: string;
  friendCode: string;
  displayName: string;
}

interface ProfileRow {
  public_id: string;
  friend_code: string;
  display_name: string;
}

export interface NewProfile extends FriendProfile {
  accountId: string;
  createdAt: string;
}

/** The instants a change's limits are counted from: codes retired after `codesRetiredSince` are still out of use. */
export interface RetiredSince {
  codesRetiredSince: string;
  /** The account may act only if it gave no code up after this instant (a day ago to start, an hour for New code). */
  accountRetiredSince: string;
}

/** A code given up again after its year (once someone else drew it) takes its row over: retiring is an upsert. */
const RETIRE_TAKES_ROW_OVER =
  "ON CONFLICT (code) DO UPDATE SET account_id = excluded.account_id, retired_at = excluded.retired_at";

export function createProfileRepository(db: D1Database) {
  const selectProfile = (accountId: string) =>
    db.prepare("SELECT public_id, friend_code, display_name FROM friend_profiles WHERE account_id = ?").bind(accountId);

  /** Retires the code, account and instant that `source` (a SELECT of those three) gives. */
  const retireCode = (source: string, ...binds: string[]) =>
    db
      .prepare(`INSERT INTO retired_friend_codes (code, account_id, retired_at) ${source} ${RETIRE_TAKES_ROW_OVER}`)
      .bind(...binds);

  return {
    async find(accountId: string): Promise<FriendProfile | null> {
      const row = await selectProfile(accountId).first<ProfileRow>();
      return row && profileFrom(row);
    },

    /**
     * Stores the profile and returns it, or returns the profile the account has already. Stores nothing, and returns
     * null if the account has none, when the code or public ID is someone else's (the tables' unique keys), the code
     * was retired after `codesRetiredSince`, or the account gave a code up after `accountRetiredSince` (it left too
     * recently). One statement decides, so two submits at once make one profile and no read can be raced past.
     */
    async insertOrFindExisting(profile: NewProfile, { codesRetiredSince, accountRetiredSince }: RetiredSince) {
      const [, stored] = await db.batch<ProfileRow>([
        db
          .prepare(
            `INSERT INTO friend_profiles (account_id, public_id, friend_code, display_name, created_at)
             SELECT ?1, ?2, ?3, ?4, ?5
             WHERE NOT EXISTS (SELECT 1 FROM retired_friend_codes WHERE code = ?3 AND retired_at > ?6)
               AND NOT EXISTS (SELECT 1 FROM retired_friend_codes WHERE account_id = ?1 AND retired_at > ?7)
             ON CONFLICT DO NOTHING`,
          )
          .bind(
            profile.accountId,
            profile.publicId,
            profile.friendCode,
            profile.displayName,
            profile.createdAt,
            codesRetiredSince,
            accountRetiredSince,
          ),
        selectProfile(profile.accountId),
      ]);
      const row = stored?.results[0];
      return row ? profileFrom(row) : null;
    },

    /** When the account last gave a code up (New code or Leave Friends), or null if it never has. */
    async lastRetiredAt(accountId: string): Promise<string | null> {
      const row = await db
        .prepare("SELECT MAX(retired_at) AS retired_at FROM retired_friend_codes WHERE account_id = ?")
        .bind(accountId)
        .first<{ retired_at: string | null }>();
      return row?.retired_at ?? null;
    },

    /** Gives the account's profile a new name, and returns the profile, or null if the account has none. */
    async rename(accountId: string, displayName: string): Promise<FriendProfile | null> {
      const [, stored] = await db.batch<ProfileRow>([
        db.prepare("UPDATE friend_profiles SET display_name = ? WHERE account_id = ?").bind(displayName, accountId),
        selectProfile(accountId),
      ]);
      const row = stored?.results[0];
      return row ? profileFrom(row) : null;
    },

    /**
     * Swaps the account's code `oldCode` for `newCode`, unless someone has the new one, it was retired after
     * `codesRetiredSince`, or the account gave a code up after `accountRetiredSince` (within the hour), and retires
     * the old code in the same batch; then returns the account's profile, whose code shows whether it changed.
     */
    async replaceCode(
      accountId: string,
      { oldCode, newCode }: { oldCode: string; newCode: string },
      now: string,
      { codesRetiredSince, accountRetiredSince }: RetiredSince,
    ): Promise<FriendProfile | null> {
      // The retire must come straight after the swap: it runs only if the swap changed a row (`changes() > 0`).
      const [, , stored] = await db.batch<ProfileRow>([
        db
          .prepare(
            `UPDATE friend_profiles SET friend_code = ?3 WHERE account_id = ?1 AND friend_code = ?2
               AND NOT EXISTS (SELECT 1 FROM friend_profiles WHERE friend_code = ?3)
               AND NOT EXISTS (SELECT 1 FROM retired_friend_codes WHERE code = ?3 AND retired_at > ?4)
               AND NOT EXISTS (SELECT 1 FROM retired_friend_codes WHERE account_id = ?1 AND retired_at > ?5)`,
          )
          .bind(accountId, oldCode, newCode, codesRetiredSince, accountRetiredSince),
        retireCode("SELECT ?1, ?2, ?3 WHERE changes() > 0", oldCode, accountId, now),
        selectProfile(accountId),
      ]);
      const row = stored?.results[0];
      return row ? profileFrom(row) : null;
    },

    /**
     * Leaves Friends in one batch: retires the account's code, deletes its follows either way, the blocks it made and
     * then its profile. Blocks others made of it stay: they're the other person's choice. Answers whether the account
     * had a profile to leave.
     */
    async leave(accountId: string, now: string): Promise<boolean> {
      const deleteProfile = db.prepare("DELETE FROM friend_profiles WHERE account_id = ?").bind(accountId);
      const statements = [
        retireCode("SELECT friend_code, account_id, ?2 FROM friend_profiles WHERE account_id = ?1", accountId, now),
        db.prepare("DELETE FROM follows WHERE follower_account_id = ?1 OR followed_account_id = ?1").bind(accountId),
        db.prepare("DELETE FROM blocks WHERE blocker_account_id = ?").bind(accountId),
        deleteProfile,
      ];
      const results = await db.batch(statements);
      return (results[statements.indexOf(deleteProfile)]?.meta.changes ?? 0) > 0;
    },
  };
}

function profileFrom(row: ProfileRow): FriendProfile {
  return { publicId: row.public_id, friendCode: row.friend_code, displayName: row.display_name };
}
