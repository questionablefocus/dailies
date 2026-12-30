import { findGame } from "../../games/catalog";
import { publicDefinitionFor } from "../../games/rules";
import { openPuzzle, type PuzzleRefusal } from "../open-puzzle";
import { isTodaySomewhere } from "../players/local-date";
import type { PlayerContext } from "../players/player-identity";
import type { Play, SaveRejection } from "../plays/plays";
import type { PublishedPuzzle } from "../puzzles/puzzle-catalog";
import type { Services } from "../services";
import { type CalendarDate, isCalendarDate } from "../shared/calendar-date";
import { json, type PlayerRequest, respondToPlayer } from "./player-request";
import { type SaveLimits, withinAddressLimit, withinRateLimits } from "./rate-limits";

export interface PuzzleParams {
  game: string;
  date: string;
}

/** Progress the game's rules refuse is unprocessable; progress that clashes with what's saved is a conflict. */
const SAVE_REJECTION_STATUS: Record<SaveRejection, number> = {
  invalid_progress: 422,
  no_moves: 422,
  progress_rewound: 409,
  conflict: 409,
};

type OpenPuzzleResult = { puzzle: PublishedPuzzle } | { refusal: Response };

/**
 * `GET /api/v1/games/:game/puzzles/:date`: the puzzle's definition as players get it (without anything play doesn't
 * need, such as Target's solution), if this player may open it, and their play.
 */
export function getPuzzle(
  playerRequest: PlayerRequest,
  params: PuzzleParams,
  services: Services,
  now: Date,
): Promise<Response> {
  return respondToPlayer(playerRequest, services, now, async (player) => {
    const opened = await openPuzzleForApi(params, player.playerId, player.today, services);
    if ("refusal" in opened) return opened.refusal;

    const { id, game, date, number } = opened.puzzle;
    const definition = publicDefinitionFor(game, opened.puzzle.definition);
    if (definition === undefined) throw new Error(`The stored ${game} puzzle for ${date} has an invalid definition`);
    const play = await services.plays.find(player.playerId, id);
    return json({ puzzle: { game, date, number, definition }, play: play ? playView(play) : null });
  });
}

/**
 * `PUT /api/v1/games/:game/puzzles/:date/play` with `{ progress, localDate }`: saves the player's progress, storing
 * the player first if this is their first save. Every save reissues the identity cookie, so it never runs out on a
 * player who keeps playing. Saves over the rate limits are refused with 429: the limits per player and per address
 * before anything is read, and the stricter limit on first saves (which store a new player) per address before
 * anything is written.
 */
export function savePlay(
  playerRequest: PlayerRequest,
  params: PuzzleParams,
  services: Services,
  limits: SaveLimits,
  now: Date,
): Promise<Response> {
  const { request } = playerRequest;
  const saveForPlayer = async (player: PlayerContext) => {
    const body = await readSaveRequest(request, now);
    if (!body) return json({ error: "invalid_request" }, 400);

    // One read tells a first save, which has its own limit, and whether the player needs storing or noting today.
    const storage = await services.players.storage(player.playerId, now);
    const save = () => saveProgress(player, params, body, services, now, { storePlayer: storage !== "seen_today" });
    if (storage !== "not_stored") return save();
    return withinAddressLimit(request, limits.firstSavesPerAddress, save);
  };
  return withinRateLimits(request, limits, services.players.rateLimitedPlayerId(playerRequest), () =>
    respondToPlayer(playerRequest, services, now, saveForPlayer, { renew: true }),
  );
}

async function saveProgress(
  player: PlayerContext,
  params: PuzzleParams,
  { progress, localDate }: SaveRequest,
  services: Services,
  now: Date,
  { storePlayer }: { storePlayer: boolean },
): Promise<Response> {
  const opened = await openPuzzleForApi(params, player.playerId, localDate, services);
  if ("refusal" in opened) return opened.refusal;

  if (storePlayer) await services.players.ensureStored(player.playerId, now);
  const result = await services.plays.saveProgress(
    { playerId: player.playerId, puzzle: opened.puzzle, snapshot: progress, localDate },
    now,
  );
  if (!result.saved) {
    // A save that would rewind the play comes back with the saved play, for the client to carry on from.
    const savedPlay = result.reason === "progress_rewound" ? { play: playView(result.play) } : {};
    return json({ error: result.reason, ...savedPlay }, SAVE_REJECTION_STATUS[result.reason]);
  }
  return json({ play: playView(result.play) });
}

const REFUSAL_STATUS: Record<PuzzleRefusal, number> = { not_available: 404, locked: 403 };

/** Finds a published puzzle the player may open on their `playerToday`, or the API response refusing it. */
export async function openPuzzleForApi(
  params: PuzzleParams,
  playerId: string,
  playerToday: CalendarDate,
  services: Services,
): Promise<OpenPuzzleResult> {
  const game = findGame(params.game);
  if (!game) return { refusal: json({ error: "unknown_game" }, 404) };
  if (!isCalendarDate(params.date)) return { refusal: json({ error: "invalid_date" }, 400) };

  const opened = await openPuzzle(services, { game: game.slug, date: params.date, playerId, playerToday });
  if (!opened.opened) return { refusal: json({ error: opened.reason }, REFUSAL_STATUS[opened.reason]) };
  return { puzzle: opened.puzzle };
}

interface SaveRequest {
  progress: unknown;
  localDate: CalendarDate;
}

async function readSaveRequest(request: Request, now: Date): Promise<SaveRequest | undefined> {
  const body = await request.json<{ progress?: unknown; localDate?: unknown }>().catch(() => undefined);
  if (typeof body !== "object" || body === null) return undefined;
  const { progress, localDate } = body;
  if (!isCalendarDate(localDate) || !isTodaySomewhere(localDate, now)) return undefined;
  return { progress, localDate };
}

function playView(play: Play) {
  const { status, progress, outcome, onTheDay, startedAt, updatedAt, finishedAt } = play;
  return { status, progress, outcome, onTheDay, startedAt, updatedAt, finishedAt };
}
