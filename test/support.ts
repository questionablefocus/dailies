import { env, exports } from "cloudflare:workers";

import { centralPuzzle } from "../games/anagram/test-puzzles";
import type { GameSlug } from "../games/catalog";
import { createPuzzleCatalog } from "../server/puzzles/puzzle-catalog";
import { addDays, toCalendarDate } from "../server/shared/calendar-date";

export const fixtureDefinitions: Record<GameSlug, unknown> = {
  "word-guess": { answer: "crane" },
  anagram: centralPuzzle,
};

/** A date relative to the tests' today in UTC, which is "today" for players whose time zone cookie is UTC. */
export function daysFromToday(days: number): string {
  return addDays(toCalendarDate(new Date()), days);
}

export function puzzleCatalog() {
  return createPuzzleCatalog(env.DB);
}

export async function publishFixturePuzzle(game: GameSlug, date: string) {
  const result = await puzzleCatalog().publish({
    game,
    date,
    definition: fixtureDefinitions[game],
    generatorVersion: "test",
  });
  if (!result.published) throw new Error(`Could not publish ${game} ${date}: ${result.reason}`);
  return result.puzzle;
}

export function requestAsPlayer(
  path: string,
  cookies: Record<string, string> = { dailies_tz: "UTC" },
  init: RequestInit = {},
) {
  const cookie = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  return exports.default.fetch(`https://dailies.test${path}`, { ...init, headers: { cookie } });
}

export function playerIdFrom(response: Response): string | undefined {
  return response.headers.get("set-cookie")?.match(/dailies_player=([0-9A-Z]{26})/)?.[1];
}
