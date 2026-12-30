import { env } from "cloudflare:workers";

import { getMyStats } from "../../server/api/stats";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.me.stats";

export function loader({ request, context }: Route.LoaderArgs) {
  return getMyStats(playerRequest(request, context), createServices(env), new Date());
}
