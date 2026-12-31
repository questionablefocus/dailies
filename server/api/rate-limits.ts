import { clientAddressKey } from "./client-address";
import { json } from "./player-request";
import { RATE_LIMITS, type RateLimitName } from "./rate-limit-settings";

/** A Rate Limiting binding with the period it counts over, which is how long a refused client is asked to wait. */
export interface RateLimiter {
  binding: RateLimit;
  periodSeconds: number;
}

/** One action's limits: per player ID and per client address. */
export interface RequestLimits {
  perPlayer: RateLimiter;
  perAddress: RateLimiter;
}

export interface SaveLimits extends RequestLimits {
  /** First saves, which store a new player, per client address. */
  firstSavesPerAddress: RateLimiter;
}

function rateLimiter(env: Env, name: RateLimitName): RateLimiter {
  return { binding: env[name], periodSeconds: RATE_LIMITS[name].periodSeconds };
}

export function saveLimits(env: Env): SaveLimits {
  return {
    perPlayer: rateLimiter(env, "SAVES_PER_PLAYER"),
    perAddress: rateLimiter(env, "SAVES_PER_ADDRESS"),
    firstSavesPerAddress: rateLimiter(env, "FIRST_SAVES_PER_ADDRESS"),
  };
}

export function puzzleStatsLimits(env: Env): RequestLimits {
  return {
    perPlayer: rateLimiter(env, "PUZZLE_STATS_PER_PLAYER"),
    perAddress: rateLimiter(env, "PUZZLE_STATS_PER_ADDRESS"),
  };
}

/** Friends' limits: per signed-in account (the auth service's account ID) and per client address. */
export interface AccountLimits {
  perAccount: RateLimiter;
  perAddress: RateLimiter;
}

export function friendsChangeLimits(env: Env): AccountLimits {
  return {
    perAccount: rateLimiter(env, "FRIENDS_CHANGES_PER_ACCOUNT"),
    perAddress: rateLimiter(env, "FRIENDS_CHANGES_PER_ADDRESS"),
  };
}

export function friendsReadLimits(env: Env): AccountLimits {
  return {
    perAccount: rateLimiter(env, "FRIENDS_READS_PER_ACCOUNT"),
    perAddress: rateLimiter(env, "FRIENDS_READS_PER_ADDRESS"),
  };
}

/** The reload that follows a Friends change, per account: one for each change the changes limit lets through. */
export function friendsReloadLimiter(env: Env): RateLimiter {
  return rateLimiter(env, "FRIENDS_RELOADS_PER_ACCOUNT");
}

/**
 * For pages, which answer a refusal their own way: how many seconds the request's address or account must wait
 * before it's within `limits` again, or undefined if it's within them now. Counts the request, as `withinRateLimits`
 * does; a request nobody is signed in for has only its address counted, and one with `countAddress` false only its
 * account.
 */
export function waitBeforeAllowed(
  request: Request,
  limits: AccountLimits,
  accountId: string | undefined,
  { countAddress = true } = {},
): Promise<number | undefined> {
  return secondsUntilAllowed(
    addressAndIdentityChecks(request, countAddress ? limits.perAddress : null, limits.perAccount, accountId),
  );
}

/** How many seconds `key` must wait before it's within `limiter` again, or undefined if it's within it now. */
export function waitBeforeAllowedFor(limiter: RateLimiter, key: string): Promise<number | undefined> {
  return secondsUntilAllowed([{ limiter, key }]);
}

/**
 * Responds with `respond()` unless the request's address or player is over its limit, when the answer is a
 * 429 and nothing else is done. Counting the address too means a new identity cookie for each request doesn't get
 * round the player limit; a request without a player ID has only its address counted.
 */
export function withinRateLimits(
  request: Request,
  limits: RequestLimits,
  playerId: string | undefined,
  respond: () => Promise<Response>,
): Promise<Response> {
  return withinLimits(addressAndIdentityChecks(request, limits.perAddress, limits.perPlayer, playerId), respond);
}

/**
 * The checks for a request: its address (unless `perAddress` is null) and, if it has one, its player's or account's
 * ID. A request without an ID has only its address counted.
 */
function addressAndIdentityChecks(
  request: Request,
  perAddress: RateLimiter | null,
  perIdentity: RateLimiter,
  id: string | undefined,
): LimitCheck[] {
  const address = perAddress === null ? [] : [{ limiter: perAddress, key: clientAddressKey(request) }];
  const identity = id === undefined ? [] : [{ limiter: perIdentity, key: id }];
  return [...address, ...identity];
}

/** Responds with `respond()` unless the request's address is over `limiter`'s limit, when the answer is a 429. */
export function withinAddressLimit(
  request: Request,
  limiter: RateLimiter,
  respond: () => Promise<Response>,
): Promise<Response> {
  return withinLimits([{ limiter, key: clientAddressKey(request) }], respond);
}

interface LimitCheck {
  limiter: RateLimiter;
  key: string;
}

async function withinLimits(checks: LimitCheck[], respond: () => Promise<Response>): Promise<Response> {
  const wait = await secondsUntilAllowed(checks);
  return wait === undefined ? respond() : tooManyRequests(wait);
}

/** Counts the request against every check, and returns the longest period of those it's over, if any. */
async function secondsUntilAllowed(checks: LimitCheck[]): Promise<number | undefined> {
  const outcomes = await Promise.all(
    checks.map(async ({ limiter, key }) => ({ limiter, ...(await limiter.binding.limit({ key })) })),
  );
  const overLimit = outcomes.filter((outcome) => !outcome.success);
  if (overLimit.length === 0) return undefined;
  return Math.max(...overLimit.map(({ limiter }) => limiter.periodSeconds));
}

function tooManyRequests(retryAfterSeconds: number): Response {
  const response = json({ error: "rate_limited" }, 429);
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}
