-- Puzzle Catalog: every puzzle gets a repeat key, what may never repeat across a game's puzzles (the Guesswork answer,
-- the Wordsmith letter set), so "never repeats" is a database rule and publishing reads used keys from an index.
-- SQLite can't add a NOT NULL column to a table with rows, so the table is rebuilt. A puzzle whose key can't be worked
-- out fails the migration, and code that inserts a puzzle without a key fails instead of creating a repeat.
CREATE TABLE puzzles_new (
  id TEXT PRIMARY KEY,
  game TEXT NOT NULL,
  puzzle_date TEXT NOT NULL,
  number INTEGER NOT NULL,
  definition TEXT NOT NULL,
  generator_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  repeat_key TEXT NOT NULL,
  UNIQUE (game, puzzle_date),
  UNIQUE (game, number),
  UNIQUE (game, repeat_key)
);

-- Wordsmith keys are the letters joined in array order, as the code builds them (stored letters are sorted).
INSERT INTO puzzles_new (id, game, puzzle_date, number, definition, generator_version, created_at, repeat_key)
SELECT
  id,
  game,
  puzzle_date,
  number,
  definition,
  generator_version,
  created_at,
  CASE game
    WHEN 'word-guess' THEN json_extract(definition, '$.answer')
    WHEN 'anagram' THEN (SELECT group_concat(value, '' ORDER BY key) FROM json_each(puzzles.definition, '$.letters'))
  END
FROM puzzles;

DROP TABLE puzzles;

ALTER TABLE puzzles_new RENAME TO puzzles;
