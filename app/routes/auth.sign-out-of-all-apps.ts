import { redirect } from "react-router";

import { requireAuthClient } from "../auth/auth.server";
import { withFreshAnonymousPlayer } from "../auth/players.server";
import type { Route } from "./+types/auth.sign-out-of-all-apps";

/**
 * The account menu's "Sign out of all apps": signs out of Dailies first, so coming back doesn't find a session still
 * trusted for up to 15 minutes, then (through the loader) goes on to the auth service's page for signing out of every
 * Questionable Focus app, which comes back home. The device is a fresh anonymous player from then on.
 */
export async function action({ request }: Route.ActionArgs) {
  return withFreshAnonymousPlayer(
    await requireAuthClient().signOut(request, { redirectTo: "/auth/sign-out-of-all-apps" }),
  );
}

export function loader({ request }: Route.LoaderArgs) {
  return redirect(requireAuthClient().signOutOfAllAppsUrl(request));
}
