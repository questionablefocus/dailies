-- Social: who follows whom (PLAN.md §1.5 "Social", §1.9), by account ID only. One person's following is a range of
-- the key; `follows_by_followed` is one person's followers, newest first. A new table only, so it's safe to apply before
-- the deploy.
CREATE TABLE follows (
  follower_account_id TEXT NOT NULL,
  followed_account_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (follower_account_id, followed_account_id)
) WITHOUT ROWID;

CREATE INDEX follows_by_followed ON follows (followed_account_id, created_at, follower_account_id);
