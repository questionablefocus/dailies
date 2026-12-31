/**
 * The rate limits, as set by `ratelimits` in `wrangler.jsonc` (the binding reads its limit and period from there; a
 * test checks the two agree). See PLAN.md's decisions log (2026-12-30) for why these numbers.
 */
export const RATE_LIMITS = {
  /** Saves by one player: the page sends one a few seconds after the last move, so this is room for several tabs. */
  SAVES_PER_PLAYER: { limit: 30, periodSeconds: 10 },
  /** Saves from one address (an IPv6 /64): room for a classroom behind one NAT. */
  SAVES_PER_ADDRESS: { limit: 150, periodSeconds: 10 },
  /** First saves from one address, each of which stores a new player and play: new players are rare. */
  FIRST_SAVES_PER_ADDRESS: { limit: 10, periodSeconds: 60 },
  /** Puzzle stats asked for by one player: a game page asks once a play counts, and again on Try again or after a 429. */
  PUZZLE_STATS_PER_PLAYER: { limit: 5, periodSeconds: 10 },
  PUZZLE_STATS_PER_ADDRESS: { limit: 20, periodSeconds: 10 },
  /** Every Friends change by one account, in one bucket (PLAN.md §1.9 "Rate limits"): following is spread out in use. */
  FRIENDS_CHANGES_PER_ACCOUNT: { limit: 10, periodSeconds: 60 },
  FRIENDS_CHANGES_PER_ADDRESS: { limit: 20, periodSeconds: 60 },
  /** Every Friends page load: room for a class opening the board together behind one address. */
  FRIENDS_READS_PER_ACCOUNT: { limit: 20, periodSeconds: 60 },
  FRIENDS_READS_PER_ADDRESS: { limit: 120, periodSeconds: 60 },
  /** The page's reload after a Friends change, counted here instead of as a read: one for each change allowed. */
  FRIENDS_RELOADS_PER_ACCOUNT: { limit: 10, periodSeconds: 60 },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;
