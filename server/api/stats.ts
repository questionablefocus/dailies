import type { GameSlug, OutcomeOf } from "../../games/rules";
import type { PlayerContext } from "../players/player-identity";
import type { Services } from "../services";
import type { CalendarDate } from "../shared/calendar-date";
import type { PuzzleStatsOf } from "../stats/stats";
import { json, type PlayerRequest, respondToPlayer } from "./player-request";
import { openPuzzleForApi, type PuzzleParams } from "./puzzles";
import { type RequestLimits, withinRateLimits } from "./rate-limits";

/** How long the browser keeps a puzzle's stats before asking again. */
const PUZZLE_STATS_MAX_AGE_SECONDS = 60;

/** `GET /api/v1/me/stats`: the player's streaks and stats for every game. */
export function getMyStats(playerRequest: PlayerRequest, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(playerRequest, services, now, async (player) => {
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
   * Always true: `stats` include the asking player's latest play, as a save updates its puzzle's stats in the same
   * write as the play.
   * @deprecated Kept for clients that read it; the stats always count the player's play.
   */
  yourPlayCounted: true;
}

/**
 * `GET /api/v1/games/:game/puzzles/:date/stats`: everyone's stats for a puzzle this player may open, with the
 * player's own outcome. The stats are read from the puzzle's tally (one row), which already counts every save.
 * Requests over the rate limits are refused with 429 before anything is read.
 */
export function getPuzzleStats(
  playerRequest: PlayerRequest,
  params: PuzzleParams,
  services: Services,
  limits: RequestLimits,
  now: Date,
): Promise<Response> {
  const { request } = playerRequest;
  const answerForPlayer = async (player: PlayerContext) => {
    const opened = await openPuzzleForApi(params, player.playerId, player.today, services);
    if ("refusal" in opened) return opened.refusal;

    const { puzzle } = opened;
    const [ownPlay, stats] = await Promise.all([
      services.plays.findSummary(player.playerId, puzzle),
      services.stats.forPuzzle(puzzle),
    ]);
    const answer: PuzzleStatsAnswerOf<GameSlug> = {
      puzzle: { game: puzzle.game, date: puzzle.date, number: puzzle.number },
      stats,
      yourOutcome: ownPlay?.outcome ?? null,
      yourPlayCounted: true,
    };
    return Response.json(answer, { headers: { "Cache-Control": `private, max-age=${PUZZLE_STATS_MAX_AGE_SECONDS}` } });
  };
  return withinRateLimits(request, limits, services.players.rateLimitedPlayerId(playerRequest), () =>
    respondToPlayer(playerRequest, services, now, answerForPlayer),
  );
}
