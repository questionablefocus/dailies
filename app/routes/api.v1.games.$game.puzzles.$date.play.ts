import { env } from "cloudflare:workers";

import { savePlay } from "../../server/api/puzzles";
import { createServices } from "../../server/services";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date.play";

export function action({ request, params }: Route.ActionArgs) {
  if (request.method !== "PUT") return Response.json({ error: "method_not_allowed" }, { status: 405 });
  return savePlay(request, params, createServices(env), new Date());
}
