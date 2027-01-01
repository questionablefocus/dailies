import { type BrowserContext, expect, type Locator, type Page } from "@playwright/test";

import { QUIET_BEFORE_SENDING_MS } from "../../app/play/save-timing";
import { earliestFirstPuzzleDate, type GameSlug } from "../../games/catalog";
import { addDays, calendarDateIn, toCalendarDate } from "../../server/shared/calendar-date";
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

/** Saves progress on a puzzle through the API, as another tab or device would. */
export async function saveProgressViaApi(
  page: Page,
  game: GameSlug,
  date: string,
  progress: unknown,
  localDate = date,
) {
  const response = await page.request.put(`/api/v1/games/${game}/puzzles/${date}/play`, {
    data: { progress, localDate },
  });
  expect(response.ok(), `saving ${game} ${date} via API`).toBe(true);
  return response;
}

/**
 * For `expect.poll` on progress saved on the server when waiting out the normal debounce window.
 */
export const UNTIL_SAVED = { timeout: QUIET_BEFORE_SENDING_MS + 10_000 } as const;

/** Resolves once the page has saved progress for this puzzle date. */
export function progressSaved(page: Page, date: string) {
  return page.waitForResponse(
    (response) => response.request().method() === "PUT" && response.url().includes(`/${date}/play`) && response.ok(),
  );
}

/** Dispatches a background visibility transition (as switching tabs does), flushing queued saves immediately. */
export async function hidePage(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });
}

/** Flushes queued progress on `page` immediately via the visibilitychange path and waits for the server's 200. */
export async function flushProgressSave(page: Page, date: string) {
  const saved = progressSaved(page, date);
  await hidePage(page);
  await saved;
}

/** Counts `PUT .../play` save requests sent by `page` from here on. */
export function countSaves(page: Page) {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/play")) count += 1;
  });
  return {
    /** The saves sent so far, flushed after a round-trip so Playwright has delivered all request events. */
    async sent(): Promise<number> {
      await page.evaluate(() => fetch("/api/health"));
      return count;
    },
    current: () => count,
  };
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

/**
 * A time zone where the date isn't UTC's date right now, with >=1 hour margin around the 10:00–12:00 UTC crossover.
 */
export function timeZoneOnAnotherDate(): { timeZone: string; localDate: string } {
  const now = new Date();
  const timeZone = now.getUTCHours() >= 11 ? "Pacific/Kiritimati" : "Etc/GMT+12";
  const localDate = calendarDateIn(timeZone, now)!;
  expect(localDate).not.toBe(toCalendarDate(now));
  test.skip(localDate < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  return { timeZone, localDate };
}

/**
 * Two adjacent calendar dates (`day`, `nextDay`) that are BOTH "today" somewhere on Earth right now with at least
 * 2 hours of margin before either rolls over, avoiding any UTC midnight or noon skip/flake window.
 */
export function adjacentLiveDays(): { day: string; nextDay: string; startZone: string; nextDayZone: string } {
  const now = new Date();
  const utcHour = now.getUTCHours();
  const [startZone, nextDayZone] =
    utcHour < 10
      ? (["Etc/GMT+12", "UTC"] as const)
      : utcHour < 20
        ? (["UTC", "Pacific/Kiritimati"] as const)
        : (["Etc/GMT+12", "Etc/GMT-6"] as const);
  const day = calendarDateIn(startZone, now)!;
  const nextDay = calendarDateIn(nextDayZone, now)!;
  expect(nextDay).toBe(addDays(day, 1));
  test.skip(day < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  return { day, nextDay, startZone, nextDayZone };
}

/**
 * Moves a page with an installed Playwright clock from 23:58 on `day` to 00:02 on `nextDay`, shifting the server's
 * time-zone cookie to `nextDayZone` so the real server clock agrees the night has passed, then focuses the window.
 */
export async function advanceOvernight(
  context: BrowserContext,
  page: Page,
  baseURL: string,
  nextDayZone: string,
  nextDay: string,
) {
  await context.addCookies([{ ...timeZoneCookie(baseURL), value: nextDayZone }]);
  await page.clock.setSystemTime(new Date(`${nextDay}T12:02:00Z`));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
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

export function centreOf(box: { x: number; y: number; width: number; height: number }) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Checks that an element's text (glyphs and line spacing) lies within its box, so it isn't cut off or spilling over. */
export async function expectTextInside(element: Locator) {
  const box = await boxOf(element);
  const text = await element.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x, y, width, height };
  });
  expect(text.width).toBeGreaterThan(0);
  expect(text.x).toBeGreaterThanOrEqual(box.x);
  expect(text.y).toBeGreaterThanOrEqual(box.y);
  expect(text.x + text.width).toBeLessThanOrEqual(box.x + box.width);
  expect(text.y + text.height).toBeLessThanOrEqual(box.y + box.height);
}

/** An element's computed font size, in CSS px. */
export async function fontSizeOf(element: Locator): Promise<number> {
  return element.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
}

/** How much room an element's text actually inks (its glyphs' outlines, without line spacing), in CSS px. */
export async function inkSizeOf(element: Locator): Promise<{ width: number; height: number }> {
  return element.evaluate((node) => {
    const style = getComputedStyle(node);
    const context = document.createElement("canvas").getContext("2d")!;
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const ink = context.measureText(node.textContent ?? "");
    return {
      width: ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight,
      height: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent,
    };
  });
}

/**
 * Where an element's own text (its first text node, leaving out any child such as a badge) is inked on the page: its
 * glyphs' outlines, without line spacing, in CSS px. Approximate to about a pixel: the canvas that measures the ink
 * can't apply `font-variant-numeric` (such as tabular figures) or letter spacing, so allow a pixel's slack.
 */
export async function inkBoxOf(element: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  return element.evaluate((node) => {
    const text = [...node.childNodes].find((child) => child.nodeType === Node.TEXT_NODE)!;
    const range = document.createRange();
    range.selectNodeContents(text);
    const line = range.getBoundingClientRect();
    const style = getComputedStyle(node);
    const context = document.createElement("canvas").getContext("2d")!;
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const ink = context.measureText(text.textContent ?? "");
    const baseline = line.top + ink.fontBoundingBoxAscent;
    return {
      x: line.left - ink.actualBoundingBoxLeft,
      y: baseline - ink.actualBoundingBoxAscent,
      width: ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight,
      height: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent,
    };
  });
}

/**
 * The WCAG contrast ratio between an element's text colour and its background colour, which must be opaque: it throws
 * for a transparent or translucent background (what shows through isn't measured), and it ignores background images.
 * With `throughTransparent`, a transparent background is looked through to the nearest ancestor's instead, for an
 * element drawn straight on its container (never one positioned over something else).
 */
export async function contrastOf(element: Locator, { throughTransparent = false } = {}): Promise<number> {
  const ratio = await element.evaluate((node, lookThrough) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const colourOf = (cssColour: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = cssColour;
      context.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
      const [r, g, b] = [red!, green!, blue!].map((channel) => {
        const value = channel / 255;
        return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return { luminance: 0.2126 * r! + 0.7152 * g! + 0.0722 * b!, alpha: alpha!, cssColour };
    };
    const backgroundOf = (styled: Element) => colourOf(getComputedStyle(styled).backgroundColor);
    let background = backgroundOf(node);
    if (lookThrough) {
      for (let ancestor = node.parentElement; background.alpha === 0 && ancestor; ancestor = ancestor.parentElement) {
        background = backgroundOf(ancestor);
      }
    }
    if (background.alpha !== 255) return { backgroundColor: background.cssColour };
    const [darker, lighter] = [colourOf(getComputedStyle(node).color).luminance, background.luminance].toSorted(
      (a, b) => a - b,
    );
    return (lighter! + 0.05) / (darker! + 0.05);
  }, throughTransparent);
  if (typeof ratio !== "number") {
    throw new Error(`contrastOf needs an opaque background, but found ${ratio.backgroundColor}`);
  }
  return ratio;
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
