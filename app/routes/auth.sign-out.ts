import { requireAuthClient } from "../auth/auth.server";
import { withFreshAnonymousPlayer } from "../auth/players.server";
import type { Route } from "./+types/auth.sign-out";

/** Signs out of Dailies, from the account menu's "Sign out" button, and goes home as a fresh anonymous player. */
export async function action({ request }: Route.ActionArgs) {
  return withFreshAnonymousPlayer(await (await requireAuthClient()).signOut(request, { redirectTo: "/" }));
}

/** Signing out is a POST: anything else is answered without an error in the logs. */
export function loader() {
  return new Response("Sign out with the account menu", { status: 405, headers: { Allow: "POST" } });
}
