-- Plays: Wordsmith plays saved before goal words have outcomes without goal progress. The hourly run works them out
-- again from each play's progress (server/upgrades/wordsmith-goal-words.ts). Only those plays are in this partial
-- index, so finding them reads nothing once they're all upgraded, and new plays never enter it.
CREATE INDEX plays_wordsmith_without_goal_words ON plays (id)
WHERE game = 'anagram' AND json_extract(outcome, '$.done') IS NULL;
