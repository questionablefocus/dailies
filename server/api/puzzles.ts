import { findGame } from "../../games/catalog";
import { isTodaySomewhere } from "../players/local-date";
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

/** `GET /api/v1/games/:game/puzzles/:date`: the puzzle's definition, if this player may open it, and their play. */
export function getPuzzle(request: Request, params: PuzzleParams, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    const opened = await openPuzzle(params, player.playerId, player.today, services);
    if ("refusal" in opened) return opened.refusal;

    const { id, game, date, number, definition } = opened.puzzle;
    const play = await services.plays.find(player.playerId, id);
    return json({ puzzle: { game, date, number, definition }, play: play ? playView(play) : null });
  });
}

/** `PUT /api/v1/games/:game/puzzles/:date/play` with `{ progress, localDate }`: saves the player's progress. */
export function savePlay(request: Request, params: PuzzleParams, services: Services, now: Date): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    const body = await readSaveRequest(request, now);
    if (!body) return json({ error: "invalid_request" }, 400);

    const opened = await openPuzzle(params, player.playerId, body.localDate, services);
    if ("refusal" in opened) return opened.refusal;

    const result = await services.plays.saveProgress(
      { playerId: player.playerId, puzzle: opened.puzzle, snapshot: body.progress, localDate: body.localDate },
      now,
    );
    if (!result.saved) return json({ error: result.reason }, SAVE_REJECTION_STATUS[result.reason]);
    return json({ play: playView(result.play) });
  });
}

/** Finds a published puzzle the player may open on their `playerToday`, or the response refusing it. */
export async function openPuzzle(
  params: PuzzleParams,
  playerId: string,
  playerToday: CalendarDate,
  services: Services,
): Promise<OpenPuzzleResult> {
  const game = findGame(params.game);
  if (!game) return { refusal: json({ error: "unknown_game" }, 404) };
  if (!isCalendarDate(params.date)) return { refusal: json({ error: "invalid_date" }, 400) };

  const access = await services.access.toPuzzle(playerId, params.date, playerToday);
  if (access === "not_yet_available") return { refusal: json({ error: "not_available" }, 404) };
  const puzzle = await services.puzzles.find(game.slug, params.date);
  if (!puzzle) return { refusal: json({ error: "not_available" }, 404) };
  if (access === "locked") return { refusal: json({ error: "locked" }, 403) };
  return { puzzle };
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
