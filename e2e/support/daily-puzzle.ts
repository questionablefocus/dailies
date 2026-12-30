import { expect, type Locator, type Page } from "@playwright/test";

import { QUIET_BEFORE_SENDING_MS } from "../../app/play/save-timing";
import { earliestFirstPuzzleDate, type GameSlug } from "../../games/catalog";
import { calendarDateIn, toCalendarDate } from "../../server/shared/calendar-date";
import { test } from "./test";

export interface DailyPuzzle<Definition> {
  date: string;
  number: number;
  definition: Definition;
}

/** Today's date for a game, as the player's browser sees it (from the time zone cookie). */
export async function todaysDate(page: Page, game: GameSlug): Promise<string> {
  const { games } = await (await page.request.get("/api/v1/games")).json();
  return games.find((each: { slug: string }) => each.slug === game).today.date;
}

/** A game's puzzle for a date, from the API. Fails the test if the player can't open it. */
export async function puzzleFor<Definition>(
  page: Page,
  game: GameSlug,
  date: string,
): Promise<DailyPuzzle<Definition>> {
  const response = await page.request.get(`/api/v1/games/${game}/puzzles/${date}`);
  expect(response.ok(), `the ${game} puzzle for ${date} can be opened`).toBe(true);
  const { puzzle } = await response.json();
  return { date, number: puzzle.number, definition: puzzle.definition };
}

/** The player's progress on a puzzle as saved on the server, if they've played it. */
export async function savedProgress<Progress>(page: Page, game: GameSlug, date: string): Promise<Progress | undefined> {
  const { play } = await (await page.request.get(`/api/v1/games/${game}/puzzles/${date}`)).json();
  return play?.progress;
}

/**
 * For `expect.poll` on progress saved on the server: the page sends progress a few seconds after the player's last
 * move (app/play/progress-saver.ts), longer than `expect.poll` waits by default.
 */
export const UNTIL_SAVED = { timeout: QUIET_BEFORE_SENDING_MS + 10_000 } as const;

/** Resolves once the page has saved progress for this puzzle date. */
export function progressSaved(page: Page, date: string) {
  return page.waitForResponse(
    (response) => response.request().method() === "PUT" && response.url().includes(`/${date}/play`) && response.ok(),
  );
}

/** A date as daily puzzle pages show it, for example "10 Mar". */
export function shortDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** A date as the home page heads it, for example "Wednesday 10 March". */
export function longDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "");
}

/** A time zone where the date isn't the date in UTC right now: UTC+14 from 10:00 UTC, otherwise UTC−12. */
export function timeZoneOnAnotherDate(): { timeZone: string; localDate: string } {
  const timeZone = new Date().getUTCHours() >= 10 ? "Pacific/Kiritimati" : "Etc/GMT+12";
  const localDate = calendarDateIn(timeZone, new Date())!;
  expect(localDate).not.toBe(toCalendarDate(new Date()));
  test.skip(localDate < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  return { timeZone, localDate };
}

/** The cookie names, spelled out so a rename that drops the __Host- prefix fails the tests. */
export const TIME_ZONE_COOKIE = "__Host-dailies_tz";
export const PLAYER_COOKIE = "__Host-dailies_player";

/** The time zone cookie the page's inline script sets, for `context.addCookies`: host-only, Secure and on `/`. */
export function timeZoneCookie(baseURL: string) {
  return {
    name: TIME_ZONE_COOKIE,
    domain: new URL(baseURL).hostname,
    path: "/",
    secure: true,
    sameSite: "Lax" as const,
  };
}

/** Where an element is on the page, once it is visible. */
export async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} isn't visible`);
  return box;
}

/** Checks the Share button sits in the middle of the page's main column, to within a pixel. */
export async function expectShareButtonCentred(page: Page) {
  const share = await boxOf(page.getByRole("button", { name: "Share" }));
  const main = await boxOf(page.getByRole("main"));
  expect(Math.abs(horizontalMiddle(share) - horizontalMiddle(main))).toBeLessThanOrEqual(1);
}

function horizontalMiddle(box: { x: number; width: number }): number {
  return box.x + box.width / 2;
}
