import { env } from "cloudflare:workers";

import { getFriendsResults } from "../../server/api/friends";
import { friendsReadLimits } from "../../server/api/rate-limits";
import { createServices } from "../../server/services";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/api.v1.games.$game.puzzles.$date.friends";

export function loader({ request, params, context }: Route.LoaderArgs) {
  return getFriendsResults(
    playerRequest(request, context),
    params,
    createServices(env),
    friendsReadLimits(env),
    new Date(),
  );
}
