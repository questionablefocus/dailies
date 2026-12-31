import { SignInError } from "@questionablefocus/auth-client/errors";
import { data } from "react-router";

import { requireAuthClient } from "../auth/auth.server";
import { claimPlayerOnSignIn } from "../auth/players.server";
import type { Route } from "./+types/auth.callback";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Sign-in didn't finish | Dailies" }];
}

/**
 * Finishes signing in: claims the device's anonymous player for the account that signed in (PLAN.md §1.5,
 * "Accounts"), then starts the session and goes back to the page the sign-in started from. A sign-in that can't finish
 * (it took too long, started in another browser, or was refused) shows a page offering to try again.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const auth = await requireAuthClient();
  try {
    return await claimPlayerOnSignIn(request, await auth.handleCallback(request));
  } catch (error) {
    if (error instanceof SignInError) return data(null, { status: 400 });
    throw error;
  }
}

export default function SignInFailed() {
  return (
    <>
      <h1 className="text-2xl font-semibold">That sign-in didn't finish</h1>
      <p className="mt-2">
        <a href="/auth/sign-in" className="font-medium underline">
          Try again
        </a>
      </p>
    </>
  );
}
