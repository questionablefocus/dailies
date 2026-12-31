-- Social: who has blocked whom (PLAN.md §1.5 "Social", §1.9), by account ID only. `blocked_public_id` is copied when
-- the block is made, so Unblock has an ID to post even after the blocked person has left Friends. A new table only, so
-- it's safe to apply before the deploy.
CREATE TABLE blocks (
  blocker_account_id TEXT NOT NULL,
  blocked_account_id TEXT NOT NULL,
  blocked_public_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (blocker_account_id, blocked_account_id)
) WITHOUT ROWID;
