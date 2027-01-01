-- Stats: each account player's standing in each game, for the Friends board (PLAN.md §1.9): the latest puzzle date done
-- on its day, the streak of days done on the day ending there, and which of the 14 dates ending there were done (bit n
-- is `last_date` minus n days). A save that makes a play count on its day updates the row in the same batch as the
-- play; the owner's home and stats pages repair it from their plays. `revision` goes up with every write, so a repair
-- only lands if no save changed the row while it was reading the plays.
CREATE TABLE player_standings (
  player_id TEXT NOT NULL,
  game TEXT NOT NULL,
  last_date TEXT NOT NULL,
  streak INTEGER NOT NULL,
  recent_days INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (player_id, game)
) WITHOUT ROWID;
