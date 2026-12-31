-- Optimistic-lock version on plays. Additive so the migration is safe to apply before deploying the Worker that uses it.
ALTER TABLE plays ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
