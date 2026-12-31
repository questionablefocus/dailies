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

export function createProfileRepository(db: D1Database) {
  const selectProfile = (accountId: string) =>
    db.prepare("SELECT public_id, friend_code, display_name FROM friend_profiles WHERE account_id = ?").bind(accountId);

  return {
    async find(accountId: string): Promise<FriendProfile | null> {
      const row = await selectProfile(accountId).first<ProfileRow>();
      return row && profileFrom(row);
    },

    /**
     * Stores the profile and returns it, or returns the profile the account has already. Stores nothing, and returns
     * null if the account has none, when the code or public ID is someone else's (the tables' unique keys) or the code
     * was retired after `codesRetiredSince`. One statement decides, so two submits at once make one profile.
     */
    async insertOrFindExisting(profile: NewProfile, { codesRetiredSince }: { codesRetiredSince: string }) {
      const [, stored] = await db.batch<ProfileRow>([
        db
          .prepare(
            `INSERT INTO friend_profiles (account_id, public_id, friend_code, display_name, created_at)
             SELECT ?1, ?2, ?3, ?4, ?5
             WHERE NOT EXISTS (SELECT 1 FROM retired_friend_codes WHERE code = ?3 AND retired_at > ?6)
             ON CONFLICT DO NOTHING`,
          )
          .bind(
            profile.accountId,
            profile.publicId,
            profile.friendCode,
            profile.displayName,
            profile.createdAt,
            codesRetiredSince,
          ),
        selectProfile(profile.accountId),
      ]);
      const row = stored?.results[0];
      return row ? profileFrom(row) : null;
    },
  };
}

function profileFrom(row: ProfileRow): FriendProfile {
  return { publicId: row.public_id, friendCode: row.friend_code, displayName: row.display_name };
}
