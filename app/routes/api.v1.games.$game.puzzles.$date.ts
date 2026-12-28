import { env } from "cloudflare:workers";

import { getPuzzle } from "../../server/api/puzzles";
import { createServices } from "../../server/services";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date";

export function loader({ request, params }: Route.LoaderArgs) {
  return getPuzzle(request, params, createServices(env), new Date());
}
