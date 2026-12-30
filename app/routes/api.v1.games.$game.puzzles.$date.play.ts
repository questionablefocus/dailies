import { env } from "cloudflare:workers";

import { savePlay } from "../../server/api/puzzles";
import { saveLimits } from "../../server/api/rate-limits";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date.play";

export function action({ request, params, context }: Route.ActionArgs) {
  if (request.method !== "PUT") return Response.json({ error: "method_not_allowed" }, { status: 405 });
  return savePlay(playerRequest(request, context), params, createServices(env), saveLimits(env), new Date());
}
