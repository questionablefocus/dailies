import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import type { Route } from "./+types/friends";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Friends | Dailies" }];
}

export async function loader({ context }: Route.LoaderArgs) {
  if (context.get(sessionContext)) return { view: "signed-in" } as const;
  return { view: (await authClient()) ? "signed-out" : "sign-in-unavailable" } as const;
}

export default function FriendsPage({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {loaderData.view === "signed-in" ? (
        <p>Following your friends is coming soon.</p>
      ) : (
        <FriendsSignedOut signInAvailable={loaderData.view === "signed-out"} />
      )}
    </>
  );
}
