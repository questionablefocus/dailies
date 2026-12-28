import { createAccess } from "./access/access";
import { createPlayers } from "./players/players";
import { createPuzzleCatalog } from "./puzzles/puzzle-catalog";

/** The application services, for API handlers and React Router loaders and actions. */
export function createServices(env: Env) {
  return {
    puzzles: createPuzzleCatalog(env.DB),
    players: createPlayers(env.DB),
    access: createAccess(),
  };
}

export type Services = ReturnType<typeof createServices>;
