import type { SignedIn } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";

import { freshAnonymousPlayerCookie } from "../../server/players/player-cookie";
import { createServices } from "../../server/services";

/**
 * Finishes signing in (the callback's `response` starts `session`): the account that signed in claims the device's
 * anonymous player and takes over its plays, and the device gets a fresh anonymous player.
 */
export async function claimPlayerOnSignIn(request: Request, { session, response }: SignedIn): Promise<Response> {
  await createServices(env).players.claimOnSignIn(request, session.accountId, new Date());
  return withFreshAnonymousPlayer(response);
}

/**
 * A redirect that signs in or out, with a fresh anonymous player for the device, so nothing played signed out reaches
 * an account's players. Anything else (a refused sign-out) is left as it is.
 */
export function withFreshAnonymousPlayer(response: Response): Response {
  if (!isRedirect(response)) return response;
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie", freshAnonymousPlayerCookie(new Date()));
  return new Response(response.body, { status: response.status, headers });
}

function isRedirect(response: Response): boolean {
  return response.status >= 300 && response.status < 400;
}
