import { env } from "cloudflare:workers";

import { getPuzzle } from "../../server/api/puzzles";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date";

export function loader({ request, params, context }: Route.LoaderArgs) {
  return getPuzzle(playerRequest(request, context), params, createServices(env), new Date());
}
