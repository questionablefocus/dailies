import type { GameSlug, OutcomeOf } from "../../games/rules";
import type { PlayerContext } from "../players/player-identity";
import type { PublishedPuzzle } from "../puzzles/puzzle-catalog";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";
import type { PuzzleStats, PuzzleStatsOf } from "../stats/stats";
import { json, respondToPlayer } from "./player-request";
import { openPuzzleForApi, type PuzzleParams } from "./puzzles";
import { type RequestLimits, withinRateLimits } from "./rate-limits";

/** Puzzle stats are the same for everyone, so the edge keeps them this long before working them out again. */
const PUZZLE_STATS_MAX_AGE_SECONDS = 60;

/** `GET /api/v1/me/stats`: the player's streaks and stats for every game. */
export function getMyStats(request: Request, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    return json({ games: await services.stats.forPlayer(player.playerId, player.today) });
  });
}

/** What `GET /api/v1/games/:game/puzzles/:date/stats` answers for one game's puzzle. */
export interface PuzzleStatsAnswerOf<G extends GameSlug> {
  puzzle: { game: G; date: CalendarDate; number: number };
  stats: PuzzleStatsOf<G>;
  /** The asking player's own outcome, or null if they haven't played. */
  yourOutcome: OutcomeOf<G> | null;
  /**
   * True when `stats` include the asking player's latest play. False while their play is newer than stats that were
   * recounted moments ago: asking again after `STATS_RECOUNT_INTERVAL_SECONDS` counts it.
   */
  yourPlayCounted: boolean;
}

/** How long after the last recount of a puzzle's stats a player who has just played can force another. */
export const STATS_RECOUNT_INTERVAL_SECONDS = 10;

/**
 * A play's `updatedAt` is stamped just before it is written, so stats worked out in that moment may not include it.
 * Plays saved this soon before the stats were worked out count as newer than them.
 */
const PLAY_WRITE_ALLOWANCE_MS = 1_000;

/**
 * `GET /api/v1/games/:game/puzzles/:date/stats`: everyone's stats for a puzzle this player may open, with the
 * player's own outcome. Counts the player's latest play unless the stats were recounted in the last few seconds.
 * Requests over the rate limits are refused with 429 before anything is read. (They don't bound recounts, which read
 * every play of the puzzle: the recount interval per puzzle and location does.)
 */
export function getPuzzleStats(
  request: Request,
  params: PuzzleParams,
  services: Services,
  limits: RequestLimits,
  now: Date,
): Promise<Response> {
  const answerForPlayer = async (player: PlayerContext) => {
    const opened = await openPuzzleForApi(params, player.playerId, player.today, services);
    if ("refusal" in opened) return opened.refusal;

    const { puzzle } = opened;
    const cacheKey = statsCacheKey(puzzle.id, request);
    const [ownPlay, cached] = await Promise.all([
      services.plays.findSummary(player.playerId, puzzle),
      cachedPuzzleStats(cacheKey),
    ]);
    const counted = await statsCountingPlay(puzzle, ownPlay?.updatedAt, cached, cacheKey, services, now);
    const answer: PuzzleStatsAnswerOf<GameSlug> = {
      puzzle: { game: puzzle.game, date: puzzle.date, number: puzzle.number },
      stats: counted.stats,
      yourOutcome: ownPlay?.outcome ?? null,
      yourPlayCounted: counted.yourPlayCounted,
    };
    // An answer that doesn't count the player's play yet is asked for again shortly, so the browser mustn't keep it.
    const cacheControl = counted.yourPlayCounted ? `private, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` : "no-store";
    return Response.json(answer, { headers: { "Cache-Control": cacheControl } });
  };
  return withinRateLimits(request, limits, services.players.claimedPlayerId(request), () =>
    respondToPlayer(request, services, now, answerForPlayer),
  );
}

interface CachedPuzzleStats {
  /** When the stats were worked out, as an ISO timestamp. */
  computedAt: string;
  stats: PuzzleStats;
}

/** Keyed by puzzle ID, which never changes, under a version that changes with the cached entry's shape. */
function statsCacheKey(puzzleId: string, request: Request): string {
  return new URL(`/api/v1/puzzle-stats-cache/v6/${puzzleId}`, request.url).toString();
}

async function cachedPuzzleStats(cacheKey: string): Promise<CachedPuzzleStats | undefined> {
  const cache = await caches.open("puzzle-stats");
  return (await cache.match(cacheKey))?.json<CachedPuzzleStats>();
}

/**
 * Stats from the edge cache when another player asked recently, otherwise worked out and cached. Access is still
 * checked on every request; only the stats themselves are shared. When the asking player's own play changed after
 * the cached stats were worked out, they are recounted, but only once the cached copy is
 * `STATS_RECOUNT_INTERVAL_SECONDS` old: each recount reads every play of the puzzle, and players could otherwise force
 * one each. Until then the cached stats come back with `yourPlayCounted: false`. Requests that arrive together after
 * that each recount, as any cache miss can.
 */
async function statsCountingPlay(
  puzzle: PublishedPuzzle,
  ownPlayUpdatedAt: string | undefined,
  cached: CachedPuzzleStats | undefined,
  cacheKey: string,
  services: Services,
  now: Date,
): Promise<{ stats: PuzzleStats; yourPlayCounted: boolean }> {
  if (!cached) return { stats: await recount(puzzle, cacheKey, services, now), yourPlayCounted: true };

  const computedAt = Date.parse(cached.computedAt);
  const ownPlayIsNewer =
    ownPlayUpdatedAt !== undefined && Date.parse(ownPlayUpdatedAt) > computedAt - PLAY_WRITE_ALLOWANCE_MS;
  if (!ownPlayIsNewer) return { stats: cached.stats, yourPlayCounted: true };
  if (now.getTime() - computedAt < STATS_RECOUNT_INTERVAL_SECONDS * 1000) {
    return { stats: cached.stats, yourPlayCounted: false };
  }
  return { stats: await recount(puzzle, cacheKey, services, now), yourPlayCounted: true };
}

/** Works out the puzzle's stats from every play of it and caches them at the edge. */
async function recount(puzzle: PublishedPuzzle, cacheKey: string, services: Services, now: Date): Promise<PuzzleStats> {
  const fresh: CachedPuzzleStats = { computedAt: now.toISOString(), stats: await services.stats.forPuzzle(puzzle) };
  const cache = await caches.open("puzzle-stats");
  await cache.put(
    cacheKey,
    Response.json(fresh, { headers: { "Cache-Control": `public, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } }),
  );
  return fresh.stats;
}
