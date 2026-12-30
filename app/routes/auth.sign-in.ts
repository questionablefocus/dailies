import { requireAuthClient } from "../auth/auth.server";
import type { Route } from "./+types/auth.sign-in";

/** Sends the person to the auth service to sign in, coming back to `?return_to=` (a path on Dailies) afterwards. */
export async function loader({ request }: Route.LoaderArgs) {
  return (await requireAuthClient()).signIn(request);
}
