import { Outlet } from "react-router";

import { friendsMiddleware } from "../friends/friends-guard.server";
import { FriendsRefusal, friendsRefusalOf } from "../friends/FriendsRefusal";
import type { Route } from "./+types/friends-layout";

/** Every Friends page sits under this route, so its guard covers each one's loader and action by construction. */
export const middleware: Route.MiddlewareFunction[] = friendsMiddleware;

export default function FriendsLayout() {
  return <Outlet />;
}

/** A refused request, or a failure, shown inside the site's own page with a way back to Friends. */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <FriendsRefusal message={friendsRefusalOf(error) ?? "Something went wrong in Friends."} />;
}
