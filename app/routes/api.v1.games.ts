import { env } from "cloudflare:workers";

import { listGames } from "../../server/api/games";
import { createServices } from "../../server/services";
import type { Route } from "./+types/api.v1.games";

export function loader({ request }: Route.LoaderArgs) {
  return listGames(request, createServices(env), new Date());
}
