import type { GameSlug } from "../../games/catalog";
import { gameRules, type OutcomeOf } from "../../games/rules";
import type { PlayOutcomeChange, PlaySummaryOf } from "../plays/plays";
import { statsFor } from "./game-stats";
import { createPuzzleStatsRepository } from "./puzzle-stats-repository";
import { countIn, PUZZLE_TALLY_VERSION, type PuzzleTally, sumOfTallies, tallyChange } from "./puzzle-tally";
import type { PuzzleStatsFor } from "./stats";

/**
 * Everyone's stats for each puzzle, kept as a tally per puzzle (the `puzzle_stats` projection) so reading them reads
 * one row. Plays hands every save that changes an outcome to `writeOnOutcomeChange`, which adds the change to the
 * puzzle's tally in the same batch as the play. A tally that can't be trusted (none yet, one a save started, or one
 * kept under older tally rules) is rebuilt from every play of the puzzle when it is read.
 */
export function createPuzzleStatsProjection(db: D1Database) {
  const repository = createPuzzleStatsRepository(db);

  return {
    /** The statement adding a play's outcome change to its puzzle's tally, or none if the tally stays the same. */
    writeOnOutcomeChange(change: PlayOutcomeChange): D1PreparedStatement | undefined {
      const before = change.before === undefined ? undefined : tallyOfPlay(change.game, change.before);
      const difference = tallyChange(before, tallyOfPlay(change.game, change.after));
      if (Object.keys(difference).length === 0) return undefined;
      const puzzle = { id: change.puzzleId, game: change.game };
      return repository.addStatement(puzzle, difference, PUZZLE_TALLY_VERSION, change.savedAt);
    },

    /** Everyone's stats for one puzzle, from its tally, rebuilt from `playsOfPuzzle` first if it can't be trusted. */
    async statsFor<G extends GameSlug>(
      puzzle: { id: string; game: G },
      playsOfPuzzle: () => Promise<readonly PlaySummaryOf<G>[]>,
      now: Date = new Date(),
    ): Promise<PuzzleStatsFor<G>> {
      const stored = await repository.find(puzzle.id);
      if (stored?.tallyVersion === PUZZLE_TALLY_VERSION) return puzzleStatsFrom(puzzle.game, stored.tally);

      // Read after the stored tally, so a save between the two reads is in the plays and also moves the revision.
      const plays = await playsOfPuzzle();
      const tally = sumOfTallies(plays.map((play) => tallyOfPlay(puzzle.game, play.outcome)));
      await repository.storeRebuilt(puzzle, tally, PUZZLE_TALLY_VERSION, stored?.revision, now.toISOString());
      return puzzleStatsFrom(puzzle.game, tally);
    },
  };
}

/** What one play adds to its puzzle's tally: a player, a completion if it counts toward the streak, and its game's counts. */
function tallyOfPlay<G extends GameSlug>(game: G, outcome: OutcomeOf<G>): PuzzleTally {
  const counts = gameRules[game].countsTowardStreak(outcome as never);
  return { players: 1, completions: counts ? 1 : 0, ...statsFor(game).puzzleTally(outcome) };
}

function puzzleStatsFrom<G extends GameSlug>(game: G, tally: PuzzleTally): PuzzleStatsFor<G> {
  const tagged: { game: G } = { game };
  const everyGameHas = { players: countIn(tally, "players"), completions: countIn(tally, "completions") };
  return { ...tagged, ...everyGameHas, ...statsFor(game).puzzleStats(tally) } as PuzzleStatsFor<G>;
}

export type PuzzleStatsProjection = ReturnType<typeof createPuzzleStatsProjection>;
