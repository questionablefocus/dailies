import { data, isRouteErrorResponse, Link } from "react-router";

/** A request a page refused on purpose, such as one over a rate limit: what to show, and where to go back to. */
interface PageRefusal {
  heading: string;
  message: string;
  back: { to: string; label: string };
}

/**
 * A refusal to throw from a loader, action or middleware. React Router renders an error thrown by middleware before any
 * loader at the root's boundary on a page load, and at the nearest boundary on a navigation, so `ErrorPage` shows it as
 * the page it came from wherever it lands.
 */
export function pageRefusal(refusal: PageRefusal, status: number) {
  return data({ refusal }, { status });
}

function pageRefusalOf(error: unknown): PageRefusal | undefined {
  if (!isRouteErrorResponse(error)) return undefined;
  const refusal: unknown = isObject(error.data) ? error.data.refusal : undefined;
  if (!isObject(refusal) || !isObject(refusal.back)) return undefined;
  const { heading, message, back } = refusal;
  if (typeof heading !== "string" || typeof message !== "string") return undefined;
  if (typeof back.to !== "string" || typeof back.label !== "string") return undefined;
  return { heading, message, back: { to: back.to, label: back.label } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** What an error boundary shows: a page's own refusal with its way back, or what went wrong. */
export function ErrorPage({ error }: { error: unknown }) {
  const refusal = pageRefusalOf(error);
  if (refusal) {
    return (
      <>
        <h1 className="mb-4 text-2xl font-semibold">{refusal.heading}</h1>
        <p role="alert">{refusal.message}</p>
        <Link to={refusal.back.to} reloadDocument className="mt-4 inline-block font-medium underline">
          {refusal.back.label}
        </Link>
      </>
    );
  }
  return <WhatWentWrong error={error} />;
}

function WhatWentWrong({ error }: { error: unknown }) {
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
