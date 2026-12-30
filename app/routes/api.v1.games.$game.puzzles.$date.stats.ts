import { env } from "cloudflare:workers";

import { puzzleStatsLimits } from "../../server/api/rate-limits";
import { getPuzzleStats } from "../../server/api/stats";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date.stats";

export function loader({ request, params, context }: Route.LoaderArgs) {
  return getPuzzleStats(
    playerRequest(request, context),
    params,
    createServices(env),
    puzzleStatsLimits(env),
    new Date(),
  );
}
