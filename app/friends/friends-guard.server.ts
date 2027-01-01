import type { Session } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";
import { createContext, type MiddlewareFunction, type RouterContextProvider } from "react-router";

import {
  type AccountLimits,
  friendsChangeLimits,
  friendsReadCountsAddress,
  friendsReadLimits,
  waitBeforeAllowed,
} from "../../server/api/rate-limits";
import { isFromThisSite } from "../../server/api/same-origin";
import { sessionContext } from "../auth/session-context";
import { pageRefusal } from "../components/ErrorPage";

/** What the guard decided that the response needs to say, for `setFriendsResponseHeaders` to write. */
interface ResponseNotes {
  retryAfterSeconds: number | null;
}

const responseNotesContext = createContext<ResponseNotes | null>(null);

const SIGN_IN_TO_CHANGE = "Sign in to make changes in Friends.";

type RequestKind = "change" | "read";

/** What each kind of request counts against, and what a refusal over that limit says. */
const KINDS: Record<RequestKind, { limits: (env: Env) => AccountLimits; tooMany: string }> = {
  change: { limits: friendsChangeLimits, tooMany: "Too many changes. Try again in a minute." },
  read: { limits: friendsReadLimits, tooMany: "Too many requests. Try again in a minute." },
};

/**
 * Writes what every Friends response must say: never cached or shared (it's about who you are to your friends), never
 * framed by another page, and when to try again after a refusal over a limit. It runs outside `guardFriendsRequests`,
 * as a middleware can't change the answer to an error it throws itself; the guard's refusals reach it already
 * rendered.
 */
const setFriendsResponseHeaders: MiddlewareFunction<Response> = async ({ context }, next) => {
  const notes: ResponseNotes = { retryAfterSeconds: null };
  context.set(responseNotesContext, notes);
  const response = await next();
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  // No page may frame a Friends page, so none can trick a click on Follow (an invite link's one-press change).
  headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  if (notes.retryAfterSeconds !== null) headers.set("Retry-After", String(notes.retryAfterSeconds));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

/**
 * What every request to a Friends page goes through before its loader or action (PLAN.md §1.9): a change (any method
 * but GET and HEAD) must come from the site's own pages and a signed-in account, and counts against the Friends
 * changes limits; anything else counts against the reads limits when someone is signed in. A signed-out read counts
 * against nothing: it reads nothing from D1 (the page says what Friends is), and the header's Friends icon, shown to
 * everyone, mustn't let curious signed-out players use up an address's reads that signed-in players behind it need. A
 * refusal is thrown as a page refusal.
 */
const guardFriendsRequests: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const notes = context.get(responseNotesContext)!;
  const session = context.get(sessionContext);
  const kind: RequestKind = request.method === "GET" || request.method === "HEAD" ? "read" : "change";
  if (kind === "change") {
    if (!isFromThisSite(request)) throw friendsRefusal("Changes in Friends can only be made on Dailies.", 403);
    if (!session) throw friendsRefusal(SIGN_IN_TO_CHANGE, 401);
  }
  if (!session) return next();
  // Only reads another site asks for are spared the address limit: a change's Sec-Fetch-Site could be forged by a script.
  const wait = await waitBeforeAllowed(request, KINDS[kind].limits(env), session.accountId, {
    countAddress: kind === "change" || friendsReadCountsAddress(request),
  });
  if (wait !== undefined) {
    notes.retryAfterSeconds = wait;
    throw friendsRefusal(KINDS[kind].tooMany, 429);
  }
  return next();
};

/**
 * The account a Friends change is made for: the guard has refused any change from someone signed out, so this only
 * throws if a change somehow got past it.
 */
export function accountMakingTheChange(context: Readonly<RouterContextProvider>): Session {
  const session = context.get(sessionContext);
  if (!session) throw friendsRefusal(SIGN_IN_TO_CHANGE, 401);
  return session;
}

/** For a Friends action asked for a change it doesn't make (no form on the site sends one). */
export function refuseUnknownFriendsChange(): never {
  throw friendsRefusal("That isn't a change Friends knows.", 422);
}

function friendsRefusal(message: string, status: number) {
  return pageRefusal({ heading: "Friends", message, back: { to: "/friends", label: "Back to Friends" } }, status);
}

/** The Friends layout's middleware, outermost first: the headers wrap the guard's answers, refusals included. */
export const friendsMiddleware = [setFriendsResponseHeaders, guardFriendsRequests];
