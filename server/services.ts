import { createAccess } from "./access/access";
import { createPlayers } from "./players/players";
import { createPlays } from "./plays/plays";
import { createPuzzleCatalog } from "./puzzles/puzzle-catalog";
import { createStats } from "./stats/stats";

/** The application services, for API handlers and React Router loaders and actions. */
export function createServices(env: Env) {
  const plays = createPlays(env.DB);
  return {
    puzzles: createPuzzleCatalog(env.DB),
    players: createPlayers(env.DB),
    access: createAccess(),
    plays,
    stats: createStats(plays),
  };
}

export type Services = ReturnType<typeof createServices>;
