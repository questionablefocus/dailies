-- Stats: a tally per puzzle of everyone's plays (players, completions and each game's counts and sums), kept up to date
-- as saves change outcomes, so reading a puzzle's stats reads one row instead of every play. Refers to the puzzle by ID
-- only. `tally_version` is NULL until the tally has been rebuilt from every play of the puzzle (a row a save created,
-- or one saved under other tally rules, is rebuilt before it is read), and `revision` goes up with every change, so a
-- rebuild only lands if no save changed the tally while it was reading the plays.
CREATE TABLE puzzle_stats (
  puzzle_id TEXT PRIMARY KEY,
  game TEXT NOT NULL,
  tally TEXT NOT NULL,
  tally_version INTEGER,
  revision INTEGER NOT NULL,
  updated_at TEXT NOT NULL
) WITHOUT ROWID;
