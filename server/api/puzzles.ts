import { findGame } from "../../games/catalog";
import type { Services } from "../services";
import { isCalendarDate } from "../shared/calendar-date";
import { json, respondToPlayer } from "./player-request";

/** `GET /api/v1/games/:game/puzzles/:date`: the puzzle's definition, if this player may open it. */
export function getPuzzle(
  request: Request,
  params: { game: string; date: string },
  services: Services,
  now: Date,
): Promise<Response> {
  return respondToPlayer(request, services, now, async (player) => {
    const game = findGame(params.game);
    if (!game) return json({ error: "unknown_game" }, 404);
    if (!isCalendarDate(params.date)) return json({ error: "invalid_date" }, 400);

    const access = await services.access.toPuzzle(player.playerId, params.date, player.today);
    if (access === "not_yet_available") return json({ error: "not_available" }, 404);
    const puzzle = await services.puzzles.find(game.slug, params.date);
    if (!puzzle) return json({ error: "not_available" }, 404);
    if (access === "locked") return json({ error: "locked" }, 403);

    const { date, number, definition } = puzzle;
    return json({ puzzle: { game: game.slug, date, number, definition } });
  });
}
