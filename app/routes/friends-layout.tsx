import { Outlet } from "react-router";

import { ErrorPage } from "../components/ErrorPage";
import { friendsMiddleware } from "../friends/friends-guard.server";
import type { Route } from "./+types/friends-layout";

/** Every Friends page sits under this route, so its guard covers each one's loader and action by construction. */
export const middleware: Route.MiddlewareFunction[] = friendsMiddleware;

export default function FriendsLayout() {
  return <Outlet />;
}

/** A refused request as a Friends page with a way back; anything else as the root shows it (a 404, a dev stack). */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <ErrorPage error={error} />;
}
