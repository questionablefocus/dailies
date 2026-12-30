import type { Session } from "@questionablefocus/auth-client";
import { createContext, type RouterContextProvider } from "react-router";

import type { PlayerRequest } from "../../server/api/player-request";

/** Who's signed in for this request, from the root middleware, or null when nobody is (or sign-in isn't set up). */
export const sessionContext = createContext<Session | null>(null);

/** The request with the account signed in for it, as the server's player-facing services take it. */
export function playerRequest(request: Request, context: Readonly<RouterContextProvider>): PlayerRequest {
  return { request, accountId: context.get(sessionContext)?.accountId };
}
