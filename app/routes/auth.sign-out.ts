import { requireAuthClient } from "../auth/auth.server";
import type { Route } from "./+types/auth.sign-out";

/** Signs out of Dailies, from the account menu's "Sign out" button, and goes home. */
export function action({ request }: Route.ActionArgs) {
  return requireAuthClient().signOut(request, { redirectTo: "/" });
}

/** Signing out is a POST: anything else is answered without an error in the logs. */
export function loader() {
  return new Response("Sign out with the account menu", { status: 405, headers: { Allow: "POST" } });
}
