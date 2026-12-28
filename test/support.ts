import { env, exports } from "cloudflare:workers";
import { vi } from "vitest";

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
  const result = await puzzleCatalog().publish([
    { game, date, definition: fixtureDefinitions[game], generatorVersion: "test" },
  ]);
  if (!result.published) throw new Error(`Could not publish ${game} ${date}: ${result.reason}`);
  const [puzzle] = result.puzzles;
  if (!puzzle) throw new Error(`Publishing ${game} ${date} returned no puzzle`);
  return puzzle;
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

/** A player with their own identity cookie, who plays puzzles through the API. */
export async function newPlayer() {
  const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
  const cookies = { dailies_player: playerId, dailies_tz: "UTC" };
  const saveProgress = (game: GameSlug, date: string, progress: unknown, localDate = daysFromToday(0)) =>
    requestAsPlayer(`/api/v1/games/${game}/puzzles/${date}/play`, cookies, {
      method: "PUT",
      body: JSON.stringify({ progress, localDate }),
    });
  const saveProgressOnTheDay = (game: GameSlug, date: string, progress: unknown) =>
    atNoonOn(date, () => saveProgress(game, date, progress, date));
  return {
    playerId,
    loadPuzzle: (game: GameSlug, date: string) => requestAsPlayer(`/api/v1/games/${game}/puzzles/${date}`, cookies),
    saveProgress,
    /** Saves progress at noon (UTC) on the puzzle's own date, so it counts as played on the day. */
    saveProgressOnTheDay,
    /** Plays each puzzle on its own date, one after another, so they all count toward the streak. */
    async playEachOnTheDay(game: GameSlug, plays: readonly { date: string; progress: unknown }[]) {
      for (const { date, progress } of plays) {
        // oxlint-disable-next-line no-await-in-loop -- each save moves the shared clock, so saves can't overlap
        const response = await saveProgressOnTheDay(game, date, progress);
        if (response.status !== 200) throw new Error(`Could not save ${game} ${date}: HTTP ${response.status}`);
      }
    },
    stats: () => requestAsPlayer("/api/v1/me/stats", cookies),
    /** Fetches a page as this player and returns its HTML. */
    page: async (path: string) => (await requestAsPlayer(path, cookies)).text(),
  };
}

/** Runs `action` with the clock moved to noon UTC on `date`, then puts the clock back. */
async function atNoonOn<T>(date: string, action: () => Promise<T>): Promise<T> {
  const now = new Date();
  vi.setSystemTime(new Date(`${date}T12:00:00Z`));
  try {
    return await action();
  } finally {
    vi.setSystemTime(now);
  }
}

/** The text a reader sees in some server-rendered HTML: tags dropped, entities decoded, whitespace collapsed. */
export function visibleText(html: string): string {
  return html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
