import { env } from "cloudflare:workers";

import { getMyStats } from "../../server/api/stats";
import { createServices } from "../../server/services";
import type { Route } from "./+types/api.v1.me.stats";

export function loader({ request }: Route.LoaderArgs) {
  return getMyStats(request, createServices(env), new Date());
}
