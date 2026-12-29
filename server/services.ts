import { createPuzzleMakers } from "../generator/puzzles";
import { createAccess } from "./access/access";
import { createPlayers } from "./players/players";
import { createPlays } from "./plays/plays";
import { createPuzzlePublishing } from "./publishing/puzzle-publishing";
import { createPuzzleCatalog } from "./puzzles/puzzle-catalog";
import { createStats } from "./stats/stats";
import { bundledPuzzleSources } from "./word-lists";

/** The application services, for API handlers, React Router loaders and actions, and the Cron Trigger. */
export function createServices(env: Env) {
  const plays = createPlays(env.DB);
  const puzzles = createPuzzleCatalog(env.DB);
  return {
    puzzles,
    players: createPlayers(env.DB, { hasPlayedBefore: plays.hasPlayedBefore }),
    access: createAccess(),
    plays,
    stats: createStats(plays),
    publishing: createPuzzlePublishing(puzzles, async () => createPuzzleMakers(await bundledPuzzleSources())),
  };
}

export type Services = ReturnType<typeof createServices>;
