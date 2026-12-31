import { createPuzzleMakers } from "../generator/puzzles";
import { createAccess, everyoneHasTheArchive } from "./access/access";
import { createPlayers } from "./players/players";
import { createPlays } from "./plays/plays";
import { createPuzzlePublishing } from "./publishing/puzzle-publishing";
import { createPuzzleCatalog } from "./puzzles/puzzle-catalog";
import { createPuzzleStatsProjection } from "./stats/puzzle-stats";
import { createStats } from "./stats/stats";
import { bundledDataFiles } from "./word-lists";

/** The application services, for API handlers, React Router loaders and actions, and the Cron Trigger. */
export function createServices(env: Env) {
  const puzzleStats = createPuzzleStatsProjection(env.DB);
  // Stats keeps each puzzle's tally up to date in the batch that saves a play, without Plays importing Stats.
  const plays = createPlays(env.DB, { writeOnOutcomeChange: puzzleStats.writeOnOutcomeChange });
  const puzzles = createPuzzleCatalog(env.DB);
  return {
    puzzles,
    players: createPlayers(env.DB, plays),
    access: createAccess(everyoneHasTheArchive),
    plays,
    stats: createStats(plays, puzzleStats),
    publishing: createPuzzlePublishing(puzzles, createPuzzleMakers(bundledDataFiles)),
  };
}

export type Services = ReturnType<typeof createServices>;
