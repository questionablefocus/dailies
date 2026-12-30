import { redirect } from "react-router";

import { requireAuthClient } from "../auth/auth.server";
import type { Route } from "./+types/auth.sign-out-of-all-apps";

/**
 * The account menu's "Sign out of all apps": signs out of Dailies first, so coming back doesn't find a session still
 * trusted for up to 15 minutes, then (through the loader) goes on to the auth service's page for signing out of every
 * Questionable Focus app, which comes back home.
 */
export function action({ request }: Route.ActionArgs) {
  return requireAuthClient().signOut(request, { redirectTo: "/auth/sign-out-of-all-apps" });
}

export function loader({ request }: Route.LoaderArgs) {
  return redirect(requireAuthClient().signOutOfAllAppsUrl(request));
}
