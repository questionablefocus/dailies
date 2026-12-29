-- Puzzle Catalog: what may never repeat across a game's puzzles (the Guesswork answer, the Wordsmith letter set),
-- so "never repeats" is a database rule and publishing reads used keys from an index instead of every definition.
ALTER TABLE puzzles ADD COLUMN repeat_key TEXT;

UPDATE puzzles SET repeat_key = json_extract(definition, '$.answer') WHERE game = 'word-guess';

-- The letters joined in array order, as the code builds Wordsmith keys (stored letters are sorted).
UPDATE puzzles
SET repeat_key = (
  SELECT group_concat(letter.value, '')
  FROM (SELECT value FROM json_each(puzzles.definition, '$.letters') ORDER BY key) AS letter
)
WHERE game = 'anagram';

CREATE UNIQUE INDEX puzzles_game_repeat_key ON puzzles (game, repeat_key);
