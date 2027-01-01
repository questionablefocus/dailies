import { createAccess, everyoneHasTheArchive } from "./access/access";
import { createPlayers } from "./players/players";
import { createPlays } from "./plays/plays";
import { createPuzzleCatalog } from "./puzzles/puzzle-catalog";
import { createSocial } from "./social/social";
import { createPuzzleStatsProjection } from "./stats/puzzle-stats";
import { createStandingsProjection } from "./stats/standings";
import { createStats } from "./stats/stats";
import { statsWritesOnPlayChange } from "./stats/writes-on-play-change";

/** The application services, for API handlers and React Router loaders and actions. */
export function createServices(env: Env) {
  const puzzleStats = createPuzzleStatsProjection(env.DB);
  // Stats writes in the batch that saves a play, without Plays importing Stats.
  const standings = createStandingsProjection(env.DB);
  const plays = createPlays(env.DB, { writeOnPlayChange: statsWritesOnPlayChange(puzzleStats, standings) });
  const puzzles = createPuzzleCatalog(env.DB);
  return {
    puzzles,
    players: createPlayers(env.DB, plays),
    access: createAccess(everyoneHasTheArchive),
    plays,
    stats: createStats(plays, puzzleStats, standings),
    social: createSocial(env.DB),
  };
}

export type Services = ReturnType<typeof createServices>;
