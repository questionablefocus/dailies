import { requireAuthClient } from "../auth/auth.server";
import type { Route } from "./+types/auth.sign-out";

/** Signs out of Dailies, from the account menu's "Sign out" button, and goes home. */
export function action({ request }: Route.ActionArgs) {
  return requireAuthClient().signOut(request, { redirectTo: "/" });
}
