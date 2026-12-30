import { requireAuthClient } from "../auth/auth.server";
import { SIGN_OUT_OF_ALL_APPS } from "../auth/sign-out-scope";
import type { Route } from "./+types/auth.sign-out";

/**
 * Signs out of Dailies, from the account menu's form, and goes home. "Sign out of all apps" signs out of Dailies first
 * (so coming back doesn't find the session still trusted for up to 15 minutes), then goes on to the auth service's
 * page for signing out of every Questionable Focus app, which comes back home.
 */
export async function action({ request }: Route.ActionArgs) {
  const auth = requireAuthClient();
  const scope = await request
    .clone()
    .formData()
    .then((form) => form.get("scope"))
    .catch(() => null);
  const signedOut = await auth.signOut(request, { redirectTo: "/" });
  if (scope !== SIGN_OUT_OF_ALL_APPS || !signedOut.headers.has("Location")) return signedOut;
  return redirectedTo(auth.signOutOfAllAppsUrl(request), signedOut);
}

/** `response` (a redirect) sent on to `location` instead, with its cookies. */
function redirectedTo(location: string, response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Location", location);
  return new Response(null, { status: response.status, headers });
}
