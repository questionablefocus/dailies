import { env } from "cloudflare:workers";

import { savePlay } from "../../server/api/puzzles";
import { saveLimits } from "../../server/api/rate-limits";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date.play";

function methodNotAllowed(): Response {
  return Response.json(
    { error: "method_not_allowed" },
    { status: 405, headers: { Allow: "PUT", "Cache-Control": "private, no-store" } },
  );
}

export function loader() {
  return methodNotAllowed();
}

export function action({ request, params, context }: Route.ActionArgs) {
  if (request.method !== "PUT") return methodNotAllowed();
  return savePlay(playerRequest(request, context), params, createServices(env), saveLimits(env));
}
