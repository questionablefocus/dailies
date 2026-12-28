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

/** `GET /api/v1/games/:game/puzzles/:date/stats`: everyone's stats for a puzzle this player may open. */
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
    const stats = await puzzleStatsCachedAtTheEdge(opened.puzzle, request, services);
    return Response.json(
      { puzzle: { game, date, number }, stats },
      { headers: { "Cache-Control": `private, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } },
    );
  });
}

/**
 * Stats from the edge cache when another player asked recently, otherwise worked out and cached. Access is still
 * checked on every request; only the stats themselves are shared. Keyed by puzzle ID, which never changes, under a
 * version that changes with the stats' shape.
 */
async function puzzleStatsCachedAtTheEdge(
  puzzle: PublishedPuzzle,
  request: Request,
  services: Services,
): Promise<PuzzleStats> {
  const cacheKey = new URL(`/api/v1/puzzle-stats-cache/v2/${puzzle.id}`, request.url).toString();
  const cache = await caches.open("puzzle-stats");
  const cached = await cache.match(cacheKey);
  if (cached) return cached.json<PuzzleStats>();

  const stats = await services.stats.forPuzzle(puzzle);
  await cache.put(
    cacheKey,
    Response.json(stats, { headers: { "Cache-Control": `public, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } }),
  );
  return stats;
}
