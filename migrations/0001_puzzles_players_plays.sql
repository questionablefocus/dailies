-- Puzzle Catalog: one published puzzle per game per day. Immutable once published.
CREATE TABLE puzzles (
  id TEXT PRIMARY KEY,
  game TEXT NOT NULL,
  puzzle_date TEXT NOT NULL,
  number INTEGER NOT NULL,
  definition TEXT NOT NULL,
  generator_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (game, puzzle_date),
  UNIQUE (game, number)
);

-- Players: anonymous identities, referred to by ID from other contexts.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

-- Plays: a player's attempt at a puzzle. Refers to players and puzzles by ID only (no cross-context foreign keys).
CREATE TABLE plays (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  puzzle_id TEXT NOT NULL,
  game TEXT NOT NULL,
  puzzle_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'finished')),
  progress TEXT NOT NULL,
  outcome TEXT NOT NULL,
  on_the_day INTEGER NOT NULL DEFAULT 0 CHECK (on_the_day IN (0, 1)),
  started_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  finished_at TEXT,
  UNIQUE (player_id, puzzle_id)
);

-- Player stats and streaks read a player's plays per game in date order.
CREATE INDEX plays_by_player_game_date ON plays (player_id, game, puzzle_date);
-- Global puzzle stats read every play of one puzzle.
CREATE INDEX plays_by_puzzle ON plays (puzzle_id);
