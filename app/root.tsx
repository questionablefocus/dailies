import { addSessionCookies } from "@questionablefocus/auth-client/cookies";
import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from "react-router";

import { timeZoneCookieScript } from "../server/players/local-date";
import type { Route } from "./+types/root";
import { accountState } from "./auth/account";
import { AccountMenu } from "./auth/AccountMenu";
import { authClient } from "./auth/auth.server";
import { sessionContext } from "./auth/session-context";
import { StatsLink } from "./components/StatsLink";
import { FriendsRefusal, friendsRefusalOf } from "./friends/FriendsRefusal";

import "./app.css";

/**
 * Reads who's signed in for every request, pages and API alike, and sends any cookie the check sets (a refreshed or
 * cleared session) with every response, unless the response sets that cookie itself (signing in or out).
 */
export const middleware: Route.MiddlewareFunction[] = [
  async ({ request, context }, next) => {
    const check = await (await authClient())?.getSession(request);
    context.set(sessionContext, check?.session ?? null);
    const response = await next();
    return check ? addSessionCookies(response, check.headers) : response;
  },
];

export async function loader({ context }: Route.LoaderArgs) {
  return { account: accountState(context.get(sessionContext), (await authClient()) !== null) };
}

/** Signing in and out load whole pages, so the root's data never needs loading again in the browser. */
export function shouldRevalidate() {
  return false;
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={{ __html: timeZoneCookieScript }} />
      </head>
      <body>
        <SiteHeader />
        <main className="mx-auto w-full max-w-2xl px-4 py-6">{children}</main>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function SiteHeader() {
  const account = useRouteLoaderData<typeof loader>("root")?.account;
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <Link to="/" className="text-xl font-bold tracking-tight">
          Dailies
        </Link>
        <div className="flex items-center gap-1">
          <StatsLink />
          {account && <AccountMenu account={account} />}
        </div>
      </nav>
    </header>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const friendsRefusal = friendsRefusalOf(error);
  if (friendsRefusal !== undefined) return <FriendsRefusal message={friendsRefusal} />;
  let message = "Something went wrong";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "Page not found" : "Error";
    details = error.status === 404 ? "The page you asked for doesn't exist." : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">{message}</h1>
      <p className="mt-2">{details}</p>
      {stack && (
        <pre className="mt-4 w-full overflow-x-auto p-4">
          <code>{stack}</code>
        </pre>
      )}
    </>
  );
}
