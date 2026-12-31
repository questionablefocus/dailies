-- Social: who is in Friends (PLAN.md §1.5 "Social", §1.9). One profile per account that has started Friends, by the auth
-- service's account ID only. `public_id` names a person on pages (never the account ID or the code) and never changes;
-- `friend_code` is the 5-character code friends type. New tables only, so it's safe to apply before the deploy.
CREATE TABLE friend_profiles (
  account_id TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  friend_code TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL
) WITHOUT ROWID;

-- Every code given up (New code, Leave Friends), kept out of use for a year, and by whom and when, so how often an
-- account gives codes up can be limited. `retired_at` is compared as text, so it's always written as Date's
-- toISOString() writes it (UTC, `YYYY-MM-DDTHH:MM:SS.sssZ`), never SQLite's datetime(), whose space sorts before `T`.
-- A code given up again after a year (once someone else drew it) updates its row.
CREATE TABLE retired_friend_codes (
  code TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  retired_at TEXT NOT NULL CHECK (length(retired_at) = 24 AND retired_at GLOB '[0-9][0-9][0-9][0-9]-*T*Z')
) WITHOUT ROWID;

CREATE INDEX retired_codes_by_account ON retired_friend_codes (account_id, retired_at);
