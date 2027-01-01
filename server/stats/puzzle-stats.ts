import type { GameSlug } from "../../games/catalog";
import { gameRules, type OutcomeOf } from "../../games/rules";
import type { PlayChange, StatementsAfterPlayWrite } from "../plays/plays";
import { statsFor } from "./game-stats";
import { createPuzzleStatsRepository } from "./puzzle-stats-repository";
import { type CountInto, PUZZLE_TALLY_VERSION, type PuzzleTally, tallyCountedBy } from "./puzzle-tally";

/**
 * Everyone's stats for each puzzle, kept as a tally per puzzle (the `puzzle_stats` projection) so reading them reads
 * one row. Every save that writes a play adds its outcome's change to the puzzle's tally in the same batch
 * (`tallyStatementsFor`, through Stats' `writeOnPlayChange`). A tally that can't be trusted (none yet, one a save
 * started, or one kept under older tally rules) is rebuilt from every play of the puzzle when it is read.
 */
export function createPuzzleStatsProjection(db: D1Database) {
  const repository = createPuzzleStatsRepository(db);

  return {
    /**
     * The statement adding a play's outcome change to its puzzle's tally, or none if the tally stays the same. The
     * tally's UPSERT runs only if the statement before it changed a row, and then always changes one itself.
     */
    tallyStatementsFor(change: PlayChange): StatementsAfterPlayWrite {
      const difference = tallyCountedBy((count) => {
        if (change.before) countPlay(change.game, change.before.outcome, (key, amount) => count(key, -amount));
        countPlay(change.game, change.after.outcome, count);
      });
      if (Object.keys(difference).length === 0) return [];
      const puzzle = { id: change.puzzleId, game: change.game };
      return [repository.addStatement(puzzle, difference, PUZZLE_TALLY_VERSION, change.savedAt)];
    },

    /** A puzzle's tally, rebuilt from `playsOfPuzzle` first if the stored one can't be trusted. */
    async tallyOf<G extends GameSlug>(
      puzzle: { id: string; game: G },
      playsOfPuzzle: () => Promise<readonly { outcome: OutcomeOf<G> }[]>,
      now: Date = new Date(),
    ): Promise<PuzzleTally> {
      const stored = await repository.find(puzzle.id);
      if (stored?.tallyVersion === PUZZLE_TALLY_VERSION) return stored.tally;

      // Read after the stored tally, so a save between the two reads is in the plays and also moves the revision.
      const plays = await playsOfPuzzle();
      const tally = tallyCountedBy((count) => {
        for (const play of plays) countPlay(puzzle.game, play.outcome, count);
      });
      await repository.storeRebuilt(puzzle, tally, PUZZLE_TALLY_VERSION, stored?.revision, now.toISOString());
      return tally;
    },
  };
}

/** Counts what one play adds to its puzzle's tally: a player, a completion if it counts, and its game's own counts. */
function countPlay<G extends GameSlug>(game: G, outcome: OutcomeOf<G>, count: CountInto<string>): void {
  const rules = gameRules[game];
  count("players", 1);
  if (rules.countsTowardStreak(outcome)) count("completions", 1);
  statsFor(game).countPlay(outcome, count);
}

export type PuzzleStatsProjection = ReturnType<typeof createPuzzleStatsProjection>;
