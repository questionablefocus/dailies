import { requireAuthClient } from "../auth/auth.server";
import { withFreshAnonymousPlayer } from "../auth/players.server";
import type { Route } from "./+types/auth.sign-out-of-all-apps";

/**
 * The account menu's "Sign out of all apps": signs out of Dailies at once, then goes on to the auth service's page for
 * signing out of every Questionable Focus app, which comes back home. The device is a fresh anonymous player from then
 * on.
 */
export async function action({ request }: Route.ActionArgs) {
  return withFreshAnonymousPlayer(await (await requireAuthClient()).signOutOfAllApps(request));
}

export { signOutIsPostOnly as loader } from "../auth/post-only";
