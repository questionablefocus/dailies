import { gameRules, type GameSlug, type OutcomeOf } from "../../games/rules";
import { CorruptStoredDataError } from "../game-adapters";
import type { PublishedPuzzle } from "../puzzles/puzzle-catalog";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";
import type { PuzzleStats, PuzzleStatsOf } from "../stats/stats";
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

/** What `GET /api/v1/games/:game/puzzles/:date/stats` answers for one game's puzzle. */
export interface PuzzleStatsAnswerOf<G extends GameSlug> {
  puzzle: { game: G; date: CalendarDate; number: number };
  stats: PuzzleStatsOf<G>;
  /** The asking player's own outcome, or null if they haven't played. */
  yourOutcome: OutcomeOf<G> | null;
  /**
   * True when `stats` include the asking player's latest play. False while their play is newer than stats that were
   * worked out moments ago: asking again after `STATS_RECOUNT_INTERVAL_SECONDS` counts it.
   */
  yourPlayCounted: boolean;
}

export type PuzzleStatsAnswer = { [G in GameSlug]: PuzzleStatsAnswerOf<G> }[GameSlug];

/** The shortest time between two recounts of one puzzle's stats forced by players who have just played. */
export const STATS_RECOUNT_INTERVAL_SECONDS = 10;

/**
 * `GET /api/v1/games/:game/puzzles/:date/stats`: everyone's stats for a puzzle this player may open, with the
 * player's own outcome. Counts the player's latest play unless the stats were recounted in the last few seconds.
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

    const { id, game, date, number } = opened.puzzle;
    const [ownPlay, cached] = await Promise.all([
      services.plays.find(player.playerId, id),
      cachedPuzzleStats(statsCacheKey(id, request)),
    ]);
    const counted = await statsCountingPlay(opened.puzzle, ownPlay?.updatedAt, cached, request, services, now);
    const answer: PuzzleStatsAnswer = {
      puzzle: { game, date, number },
      stats: counted.stats,
      yourOutcome: ownPlay ? outcomeOfStoredPlay(game, ownPlay.outcome) : null,
      yourPlayCounted: counted.yourPlayCounted,
    } as PuzzleStatsAnswer;
    return Response.json(answer, { headers: { "Cache-Control": `private, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } });
  });
}

interface CachedPuzzleStats {
  /** When the stats were worked out, as an ISO timestamp. */
  computedAt: string;
  stats: PuzzleStats;
}

/** Keyed by puzzle ID, which never changes, under a version that changes with the cached entry's shape. */
function statsCacheKey(puzzleId: string, request: Request): string {
  return new URL(`/api/v1/puzzle-stats-cache/v3/${puzzleId}`, request.url).toString();
}

async function cachedPuzzleStats(cacheKey: string): Promise<CachedPuzzleStats | undefined> {
  const cache = await caches.open("puzzle-stats");
  return (await cache.match(cacheKey))?.json<CachedPuzzleStats>();
}

/**
 * Stats from the edge cache when another player asked recently, otherwise worked out and cached. Access is still
 * checked on every request; only the stats themselves are shared. When the asking player's own play changed after
 * the cached stats were worked out, they are recounted, but at most once every `STATS_RECOUNT_INTERVAL_SECONDS` per
 * puzzle (and data centre), however many players finish: each recount reads every play of the puzzle. Until then the
 * cached stats come back with `yourPlayCounted: false`.
 */
async function statsCountingPlay(
  puzzle: PublishedPuzzle,
  ownPlayUpdatedAt: string | undefined,
  cached: CachedPuzzleStats | undefined,
  request: Request,
  services: Services,
  now: Date,
): Promise<{ stats: PuzzleStats; yourPlayCounted: boolean }> {
  // A play saved in the same millisecond the stats were worked out may have missed them, so that counts as newer.
  const ownPlayIsNewer =
    ownPlayUpdatedAt !== undefined && cached !== undefined && cached.computedAt <= ownPlayUpdatedAt;
  const recountedRecently =
    cached !== undefined && now.getTime() - Date.parse(cached.computedAt) < STATS_RECOUNT_INTERVAL_SECONDS * 1000;
  if (cached && !ownPlayIsNewer) return { stats: cached.stats, yourPlayCounted: true };
  if (cached && recountedRecently) return { stats: cached.stats, yourPlayCounted: false };

  const fresh: CachedPuzzleStats = { computedAt: now.toISOString(), stats: await services.stats.forPuzzle(puzzle) };
  const cache = await caches.open("puzzle-stats");
  await cache.put(
    statsCacheKey(puzzle.id, request),
    Response.json(fresh, { headers: { "Cache-Control": `public, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } }),
  );
  return { stats: fresh.stats, yourPlayCounted: true };
}

function outcomeOfStoredPlay(game: GameSlug, stored: unknown) {
  const outcome = gameRules[game].parseOutcome(stored);
  if (outcome === undefined) throw new CorruptStoredDataError("A saved play's outcome no longer parses");
  return outcome;
}
