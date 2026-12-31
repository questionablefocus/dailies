-- Plays: the home page's streaks read only a player's plays that counted on the day, which archive plays never do
-- (PLAN.md §1.8), so that read doesn't grow with the archive. A partial index holds only those plays: a play that
-- doesn't count on the day adds no row to it.
CREATE INDEX plays_on_the_day_by_player_game_date ON plays (player_id, game, puzzle_date) WHERE on_the_day = 1;
