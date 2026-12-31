import { env } from "cloudflare:workers";
import { createContext, data, type MiddlewareFunction } from "react-router";

import { friendsChangeLimits, friendsReadLimits, waitBeforeAllowed } from "../../server/api/rate-limits";
import { refuseCrossOrigin } from "../../server/api/same-origin";
import { sessionContext } from "../auth/session-context";
import type { FriendsRefusalData } from "./FriendsRefusal";

const TOO_MANY_CHANGES = "Too many changes. Try again in a minute.";
const TOO_MANY_REQUESTS = "Too many requests. Try again in a minute.";
const SIGN_IN_TO_CHANGE = "Sign in to make changes in Friends.";

/** How many seconds a request over a Friends limit must wait, for the response's Retry-After. */
const retryAfterContext = createContext<number | null>(null);

/**
 * Every response from a Friends page, a refusal included, is about who you are to your friends, so none is ever cached
 * or shared; a refusal over a limit says when to try again. Runs outside `guardFriendsRequests`, whose refusals reach
 * it already rendered.
 */
const keepOutOfCaches: MiddlewareFunction<Response> = async ({ context }, next) => {
  const response = await next();
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  const retryAfter = context.get(retryAfterContext);
  if (retryAfter !== null) headers.set("Retry-After", String(retryAfter));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

/**
 * What every request to a Friends page goes through before its loader or action (PLAN.md §1.9): a change (any method
 * but GET and HEAD) must come from the site's own pages and a signed-in account, and counts against the Friends
 * changes limits; anything else counts against the reads limits. A refusal is thrown, shown by `FriendsRefusal`.
 */
const guardFriendsRequests: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const session = context.get(sessionContext);
  const isChange = request.method !== "GET" && request.method !== "HEAD";
  if (isChange) {
    refuseCrossOrigin(request);
    if (!session) throw refusal(SIGN_IN_TO_CHANGE, 401);
  }
  const limits = isChange ? friendsChangeLimits(env) : friendsReadLimits(env);
  const wait = await waitBeforeAllowed(request, limits, session?.accountId);
  if (wait !== undefined) {
    context.set(retryAfterContext, wait);
    throw refusal(isChange ? TOO_MANY_CHANGES : TOO_MANY_REQUESTS, 429);
  }
  return next();
};

function refusal(message: string, status: number) {
  return data<FriendsRefusalData>({ friendsRefusal: message }, { status });
}

export const friendsMiddleware = [keepOutOfCaches, guardFriendsRequests];
