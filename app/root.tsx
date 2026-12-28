import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import { timeZoneCookieScript } from "../server/players/local-date";
import type { Route } from "./+types/root";

import "./app.css";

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
        <div className="flex min-h-dvh flex-col">
          <SiteHeader />
          <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">{children}</main>
          <SiteFooter />
        </div>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function SiteHeader() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <Link to="/" className="text-xl font-bold tracking-tight">
          Dailies
        </Link>
        <Link to="/stats" className="font-medium text-stone-700 hover:text-stone-950">
          Stats
        </Link>
      </nav>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 py-4 text-center text-sm text-stone-500">
      A new puzzle every day. Free, no ads.
    </footer>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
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
