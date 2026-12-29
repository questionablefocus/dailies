import type { PublishedPuzzle } from "../puzzles/puzzle-catalog";
import type { Services } from "../services";
import type { PuzzleStats } from "../stats/stats";
import { json, respondToPlayer } from "./player-request";
import { openPuzzleForApi, type PuzzleParams } from "./puzzles";

/** Puzzle stats are the same for everyone, so the edge keeps them this long before working them out again. */
const PUZZLE_STATS_MAX_AGE_SECONDS = 60;

/** `GET /api/v1/me/stats`: the player's streaks and stats for every game. */
export function getMyStats(request: Request, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    return json({ games: await services.stats.forPlayer(player.playerId, player.today) });
  });
}

/**
 * `GET /api/v1/games/:game/puzzles/:date/stats`: everyone's stats for a puzzle this player may open, always counting
 * the player's own latest play.
 */
export function getPuzzleStats(
  request: Request,
  params: PuzzleParams,
  services: Services,
  now: Date,
): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    const opened = await openPuzzleForApi(params, player.playerId, player.today, services);
    if ("refusal" in opened) return opened.refusal;

    const { game, date, number } = opened.puzzle;
    const ownPlay = await services.plays.find(player.playerId, opened.puzzle.id);
    const stats = await puzzleStatsCachedAtTheEdge(opened.puzzle, ownPlay?.updatedAt, request, services, now);
    return Response.json(
      { puzzle: { game, date, number }, stats },
      { headers: { "Cache-Control": `private, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } },
    );
  });
}

interface CachedPuzzleStats {
  /** When the stats were worked out, as an ISO timestamp. */
  computedAt: string;
  stats: PuzzleStats;
}

/**
 * Stats from the edge cache when another player asked recently, otherwise worked out and cached. Access is still
 * checked on every request; only the stats themselves are shared. Cached stats worked out before the asking player's
 * own play last changed are worked out again, so a player who has just finished always sees their own play counted.
 * Keyed by puzzle ID, which never changes, under a version that changes with the cached entry's shape.
 */
async function puzzleStatsCachedAtTheEdge(
  puzzle: PublishedPuzzle,
  ownPlayUpdatedAt: string | undefined,
  request: Request,
  services: Services,
  now: Date,
): Promise<PuzzleStats> {
  const cacheKey = new URL(`/api/v1/puzzle-stats-cache/v3/${puzzle.id}`, request.url).toString();
  const cache = await caches.open("puzzle-stats");
  const cached = await (await cache.match(cacheKey))?.json<CachedPuzzleStats>();
  const countsOwnPlay =
    ownPlayUpdatedAt === undefined || (cached !== undefined && cached.computedAt > ownPlayUpdatedAt);
  if (cached && countsOwnPlay) return cached.stats;

  const fresh: CachedPuzzleStats = { computedAt: now.toISOString(), stats: await services.stats.forPuzzle(puzzle) };
  await cache.put(
    cacheKey,
    Response.json(fresh, { headers: { "Cache-Control": `public, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } }),
  );
  return fresh.stats;
}
