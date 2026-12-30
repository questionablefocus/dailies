import { env } from "cloudflare:workers";

import { listGames } from "../../server/api/games";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.games";

export function loader({ request, context }: Route.LoaderArgs) {
  return listGames(playerRequest(request, context), createServices(env), new Date());
}
