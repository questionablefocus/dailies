import { findGame } from "../../games/catalog";
import { publicDefinitionFor } from "../../games/rules";
import { CorruptStoredDataError } from "../game-adapters";
import { openPuzzle, type PuzzleRefusal } from "../open-puzzle";
import { isTodaySomewhere } from "../players/local-date";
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

/** Maximum request body size accepted by `PUT .../play` (64 KiB). */
const MAX_SAVE_BODY_BYTES = 64 * 1024;

/** HTTP status codes for puzzles a player cannot open. Shared by the API and page loaders. */
export const PUZZLE_REFUSAL_STATUS: Record<PuzzleRefusal, number> = { not_available: 404, locked: 403 };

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
 * need, such as Target's solution), if this player may open it, and their normalized play.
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

    const { game, date, number } = opened.puzzle;
    const definition = publicDefinitionFor(game, opened.puzzle.definition);
    if (definition === undefined) {
      throw new CorruptStoredDataError(`The stored ${game} puzzle for ${date} has an invalid definition`);
    }
    const play = await services.plays.findForPuzzle(player.playerId, opened.puzzle);
    return json({ puzzle: { game, date, number, definition }, play: play ? playView(play) : null });
  });
}

/**
 * `PUT /api/v1/games/:game/puzzles/:date/play` with `{ progress, localDate }`: saves the player's progress, storing
 * the player first if this is their first save. Every accepted save (and 409 `progress_rewound`) reissues the identity
 * cookie, so it never runs out on a player who keeps playing. Saves over the rate limits are refused with 429: the
 * limits per player and per address before anything is read, and the stricter limit on first saves (which store a new
 * player) per address only once a valid write is about to land.
 */
export function savePlay(
  playerRequest: PlayerRequest,
  params: PuzzleParams,
  services: Services,
  limits: SaveLimits,
  clock: () => Date = () => new Date(),
): Promise<Response> {
  const { request } = playerRequest;
  return withinRateLimits(request, limits, services.players.rateLimitedPlayerId(playerRequest), async () => {
    if (!findGame(params.game)) return json({ error: "unknown_game" }, 404);
    if (!isCalendarDate(params.date)) return json({ error: "invalid_date" }, 400);

    const parsed = await readSaveRequest(request, clock());
    if (parsed.status === "too_large") return json({ error: "payload_too_large" }, 413);
    if (parsed.status === "invalid") return json({ error: "invalid_request" }, 400);

    const { player, setCookies } = await services.players.identify(playerRequest, clock(), { renew: true });
    const opened = await openPuzzleForApi(params, player.playerId, parsed.value.localDate, services);
    if ("refusal" in opened) return opened.refusal;

    let firstSaveRefusal: Response | undefined;
    const ensurePlayerStored = async (): Promise<boolean> => {
      const now = clock();
      const storage = await services.players.storage(player.playerId, now);
      if (storage === "not_stored") {
        let allowed = false;
        const refusal = await withinAddressLimit(request, limits.firstSavesPerAddress, async () => {
          allowed = true;
          await services.players.ensureStored(player.playerId, now);
          return new Response(null);
        });
        if (!allowed) {
          firstSaveRefusal = refusal;
          return false;
        }
        return true;
      }
      if (storage === "seen_before_today") await services.players.ensureStored(player.playerId, now);
      return true;
    };

    const result = await services.plays.saveProgress(
      {
        playerId: player.playerId,
        puzzle: opened.puzzle,
        snapshot: parsed.value.progress,
        localDate: parsed.value.localDate,
      },
      { ensurePlayerStored, clock },
    );
    if (!result.saved) {
      if (result.reason === "aborted") {
        if (!firstSaveRefusal) throw new Error("Save aborted without a refusal response");
        return firstSaveRefusal;
      }
      // A save that would rewind the play comes back with the saved play, for the client to carry on from.
      if (result.reason === "progress_rewound") {
        return withCookies(json({ error: result.reason, play: playView(result.play) }, 409), setCookies);
      }
      return json({ error: result.reason }, SAVE_REJECTION_STATUS[result.reason]);
    }
    return withCookies(json({ play: playView(result.play) }), setCookies);
  });
}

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
  if (!opened.opened) return { refusal: json({ error: opened.reason }, PUZZLE_REFUSAL_STATUS[opened.reason]) };
  return { puzzle: opened.puzzle };
}

interface SaveRequest {
  progress: unknown;
  localDate: CalendarDate;
}

type ReadSaveResult = { status: "ok"; value: SaveRequest } | { status: "too_large" } | { status: "invalid" };

async function readSaveRequest(request: Request, now: Date): Promise<ReadSaveResult> {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    const declaredBytes = Number(contentLength);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_SAVE_BODY_BYTES) return { status: "too_large" };
  }

  const text = await readBodyUpTo(request, MAX_SAVE_BODY_BYTES);
  if (text === undefined) return { status: "too_large" };

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { status: "invalid" };
  }
  if (typeof body !== "object" || body === null) return { status: "invalid" };
  const { progress, localDate } = body as { progress?: unknown; localDate?: unknown };
  if (!isCalendarDate(localDate) || !isTodaySomewhere(localDate, now)) return { status: "invalid" };
  return { status: "ok", value: { progress, localDate } };
}

/** Reads up to `maxBytes` of UTF-8 body text, cancelling the stream and returning undefined if exceeded. */
async function readBodyUpTo(request: Request, maxBytes: number): Promise<string | undefined> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = "";
  let exceeded = false;
  try {
    for (;;) {
      // oxlint-disable-next-line no-await-in-loop -- reading bounded request body chunks sequentially
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        exceeded = true;
        break;
      }
      text += decoder.decode(value, { stream: true });
    }
    if (exceeded) {
      await reader.cancel();
      return undefined;
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function withCookies(response: Response, setCookies: readonly string[]): Response {
  for (const cookie of setCookies) response.headers.append("Set-Cookie", cookie);
  return response;
}

function playView(play: Play) {
  const { status, progress, outcome, onTheDay, startedAt, updatedAt, finishedAt } = play;
  return { status, progress, outcome, onTheDay, startedAt, updatedAt, finishedAt };
}
