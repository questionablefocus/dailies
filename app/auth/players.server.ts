import type { AuthClient } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";

import { freshAnonymousPlayerCookie } from "../../server/players/player-cookie";
import { createServices } from "../../server/services";

/**
 * Finishes the callback's response (`signedIn`, which starts the session): the account that signed in claims the
 * device's anonymous player and takes over its plays, and the device gets a fresh anonymous player.
 */
export async function claimPlayerOnSignIn(auth: AuthClient, request: Request, signedIn: Response): Promise<Response> {
  const accountId = await accountStartedBy(auth, signedIn, request);
  await createServices(env).players.claimOnSignIn(request, accountId, new Date());
  return withFreshAnonymousPlayer(signedIn);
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

/**
 * The account whose session `response` starts. The client's callback only answers with the session's cookie, so this
 * reads it back as the next request would (within its first 15 minutes, without asking the auth service).
 */
async function accountStartedBy(auth: AuthClient, response: Response, request: Request): Promise<string> {
  const cookies = response.headers.getSetCookie().map((setCookie) => setCookie.split(";")[0]);
  const nextRequest = new Request(request.url, { headers: { Cookie: cookies.join("; ") } });
  const { session } = await auth.getSession(nextRequest);
  if (!session) throw new Error("The session the callback started can't be read back");
  return session.accountId;
}

function isRedirect(response: Response): boolean {
  return response.status >= 300 && response.status < 400;
}
