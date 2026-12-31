import { accountState } from "../auth/account";
import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

export async function loader({ context }: Route.LoaderArgs) {
  return { signIn: accountState(context.get(sessionContext), (await authClient()) !== null).signIn };
}

export default function FriendsPage({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {loaderData.signIn === "signed-in" ? (
        <p>Following your friends is coming soon.</p>
      ) : (
        <FriendsSignedOut signIn={loaderData.signIn} />
      )}
    </>
  );
}
