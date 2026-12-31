import { env } from "cloudflare:workers";
import { createContext, type MiddlewareFunction } from "react-router";

import {
  type AccountLimits,
  friendsChangeLimits,
  friendsReadLimits,
  friendsReloadLimiter,
  waitBeforeAllowed,
  waitBeforeAllowedFor,
} from "../../server/api/rate-limits";
import { isAskedForByAnotherSite, isFromThisSite } from "../../server/api/same-origin";
import { sessionContext } from "../auth/session-context";
import { pageRefusal } from "../components/ErrorPage";

/**
 * A change the guard lets through sets this cookie on its answer, and the page's reload that follows (a redirect's,
 * or React Router's after a form) brings it back: that read counts against the reloads limit, one per change, not the
 * reads limit, so a change that went through is never hidden by "Too many requests". A client that keeps the cookie
 * gets at most the reloads limit's few extra reads.
 */
const RELOAD_AFTER_CHANGE_COOKIE = "__Host-dailies_friends_reload";

/** What the guard decided that the response needs to say, for `setFriendsResponseHeaders` to write. */
interface ResponseNotes {
  retryAfterSeconds: number | null;
  reloadCookie: "set" | "clear" | null;
}

const responseNotesContext = createContext<ResponseNotes | null>(null);

type RequestKind = "change" | "read";

/** What each kind of request counts against, and what a refusal over that limit says. */
const KINDS: Record<RequestKind, { limits: (env: Env) => AccountLimits; tooMany: string }> = {
  change: { limits: friendsChangeLimits, tooMany: "Too many changes. Try again in a minute." },
  read: { limits: friendsReadLimits, tooMany: "Too many requests. Try again in a minute." },
};

/**
 * Writes what every Friends response must say: never cached or shared (it's about who you are to your friends), when
 * to try again after a refusal over a limit, and the reload cookie. It runs outside `guardFriendsRequests`, as a
 * middleware can't change the answer to an error it throws itself; the guard's refusals reach it already rendered.
 */
const setFriendsResponseHeaders: MiddlewareFunction<Response> = async ({ context }, next) => {
  const notes: ResponseNotes = { retryAfterSeconds: null, reloadCookie: null };
  context.set(responseNotesContext, notes);
  const response = await next();
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  if (notes.retryAfterSeconds !== null) headers.set("Retry-After", String(notes.retryAfterSeconds));
  if (notes.reloadCookie === "set" && response.status < 400) headers.append("Set-Cookie", reloadCookie(60));
  if (notes.reloadCookie === "clear") headers.append("Set-Cookie", reloadCookie(0));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

/**
 * What every request to a Friends page goes through before its loader or action (PLAN.md §1.9): a change (any method
 * but GET and HEAD) must come from the site's own pages and a signed-in account, and counts against the Friends
 * changes limits; anything else counts against the reads limits. A refusal is thrown as a page refusal.
 */
const guardFriendsRequests: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const notes = context.get(responseNotesContext)!;
  const session = context.get(sessionContext);
  const kind: RequestKind = request.method === "GET" || request.method === "HEAD" ? "read" : "change";
  if (kind === "change") {
    if (!isFromThisSite(request)) throw friendsRefusal("Changes in Friends can only be made on Dailies.", 403);
    if (!session) throw friendsRefusal("Sign in to make changes in Friends.", 401);
  }
  const wait =
    kind === "read" && session && isReloadAfterChange(request)
      ? await waitBeforeReloadAllowed(request, session.accountId, notes)
      : await waitBeforeAllowed(request, KINDS[kind].limits(env), session?.accountId, {
          countAddress: !isAskedForByAnotherSite(request),
        });
  if (wait !== undefined) {
    notes.retryAfterSeconds = wait;
    throw friendsRefusal(KINDS[kind].tooMany, 429);
  }
  if (kind === "change") notes.reloadCookie = "set";
  return next();
};

/** A reload after a change counts against the reloads limit, or as an ordinary read once that's used up. */
async function waitBeforeReloadAllowed(request: Request, accountId: string, notes: ResponseNotes) {
  notes.reloadCookie = "clear";
  const reloadWait = await waitBeforeAllowedFor(friendsReloadLimiter(env), accountId);
  if (reloadWait === undefined) return undefined;
  return waitBeforeAllowed(request, friendsReadLimits(env), accountId);
}

function isReloadAfterChange(request: Request): boolean {
  return (request.headers.get("Cookie") ?? "").split(/;\s*/).includes(`${RELOAD_AFTER_CHANGE_COOKIE}=1`);
}

function reloadCookie(maxAgeSeconds: number): string {
  return `${RELOAD_AFTER_CHANGE_COOKIE}=1; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}`;
}

function friendsRefusal(message: string, status: number) {
  return pageRefusal({ heading: "Friends", message, back: { to: "/friends", label: "Back to Friends" } }, status);
}

/** The Friends layout's middleware, outermost first: the headers wrap the guard's answers, refusals included. */
export const friendsMiddleware = [setFriendsResponseHeaders, guardFriendsRequests];
