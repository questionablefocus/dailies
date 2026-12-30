-- Players: the anonymous players each Questionable Focus account has claimed (PLAN.md §1.5, "Accounts"). An account is
-- the auth service's account ID (the ID token's `sub`); its own player's ID is worked out from it, so it needs no table
-- of its own. A player belongs to at most one account. Refers to players by ID only, like every table.
CREATE TABLE account_players (
  player_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  claimed_at TEXT NOT NULL
);
