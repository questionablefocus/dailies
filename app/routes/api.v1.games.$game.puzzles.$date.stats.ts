import { env } from "cloudflare:workers";

import { getPuzzleStats } from "../../server/api/stats";
import { createServices } from "../../server/services";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date.stats";

export function loader({ request, params }: Route.LoaderArgs) {
  return getPuzzleStats(request, params, createServices(env), new Date());
}
