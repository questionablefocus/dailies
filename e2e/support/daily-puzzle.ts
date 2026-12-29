import { expect, type Page } from "@playwright/test";

import type { GameSlug } from "../../games/catalog";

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
