import { clientAddressKey } from "./client-address";
import { json } from "./player-request";
import { RATE_LIMITS, type RateLimitName } from "./rate-limit-settings";

/** A Rate Limiting binding with the period it counts over, which is how long a refused client is asked to wait. */
interface RateLimiter {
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

/**
 * Responds with `respond()` unless the request's address or claimed player is over its limit, when the answer is a
 * 429 and nothing else is done. Counting the address too means a new identity cookie for each request doesn't get
 * round the player limit; a request without a player ID has only its address counted.
 */
export function withinRateLimits(
  request: Request,
  limits: RequestLimits,
  claimedPlayerId: string | undefined,
  respond: () => Promise<Response>,
): Promise<Response> {
  const address = { limiter: limits.perAddress, key: clientAddressKey(request) };
  const player = claimedPlayerId === undefined ? [] : [{ limiter: limits.perPlayer, key: claimedPlayerId }];
  return withinLimits([address, ...player], respond);
}

/** Responds with `respond()` unless the request's address is over `limiter`'s limit, when the answer is a 429. */
export function withinAddressLimit(
  request: Request,
  limiter: RateLimiter,
  respond: () => Promise<Response>,
): Promise<Response> {
  return withinLimits([{ limiter, key: clientAddressKey(request) }], respond);
}

async function withinLimits(
  checks: { limiter: RateLimiter; key: string }[],
  respond: () => Promise<Response>,
): Promise<Response> {
  const outcomes = await Promise.all(
    checks.map(async ({ limiter, key }) => ({ limiter, ...(await limiter.binding.limit({ key })) })),
  );
  const overLimit = outcomes.filter((outcome) => !outcome.success);
  if (overLimit.length === 0) return respond();
  return tooManyRequests(Math.max(...overLimit.map(({ limiter }) => limiter.periodSeconds)));
}

function tooManyRequests(retryAfterSeconds: number): Response {
  const response = json({ error: "rate_limited" }, 429);
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}
