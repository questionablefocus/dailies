import { findGame } from "../../games/catalog";
import { publicDefinitionFor } from "../../games/rules";
import { openPuzzle, type PuzzleRefusal } from "../open-puzzle";
import { isTodaySomewhere } from "../players/local-date";
import type { PlayerContext } from "../players/player-identity";
import type { Play, SaveRejection } from "../plays/plays";
import type { PublishedPuzzle } from "../puzzles/puzzle-catalog";
import type { Services } from "../services";
import { type CalendarDate, isCalendarDate } from "../shared/calendar-date";
import { json, respondToPlayer } from "./player-request";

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
export function getPuzzle(request: Request, params: PuzzleParams, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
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
 * player who keeps playing.
 */
export function savePlay(request: Request, params: PuzzleParams, services: Services, now: Date): Promise<Response> {
  const saveForPlayer = async (player: PlayerContext) => {
    const body = await readSaveRequest(request, now);
    if (!body) return json({ error: "invalid_request" }, 400);

    const opened = await openPuzzleForApi(params, player.playerId, body.localDate, services);
    if ("refusal" in opened) return opened.refusal;

    await services.players.ensureStored(player.playerId, now);
    const result = await services.plays.saveProgress(
      { playerId: player.playerId, puzzle: opened.puzzle, snapshot: body.progress, localDate: body.localDate },
      now,
    );
    if (!result.saved) {
      // A save that would rewind the play comes back with the saved play, for the client to carry on from.
      const savedPlay = result.reason === "progress_rewound" ? { play: playView(result.play) } : {};
      return json({ error: result.reason, ...savedPlay }, SAVE_REJECTION_STATUS[result.reason]);
    }
    return json({ play: playView(result.play) });
  };
  return respondToPlayer(request, services, now, saveForPlayer, { renew: true });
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

async function readSaveRequest(request: Request, now: Date) {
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
