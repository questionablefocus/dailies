import { expect, type Page } from "@playwright/test";

import { saveProgressViaApi } from "./support/daily-puzzle";
import { startFriendsAs } from "./support/friends";
import { todaysGuesswork } from "./support/guesswork";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

const standings = (page: Page) => page.getByRole("list", { name: "Standings this week" }).getByRole("listitem");

/**
 * What's drawn just inside each end of the tooltip named `name`: the tooltip itself, unless something clips it or it's
 * off the screen.
 */
async function edgesDrawnOf(page: Page, name: string) {
  const tooltip = page.getByRole("tooltip", { name });
  await expect(tooltip).toBeVisible();
  const box = (await tooltip.boundingBox())!;
  return page.evaluate(
    (points) =>
      points.map(({ x, y }) => document.elementFromPoint(x, y)?.closest("[role=tooltip]")?.textContent ?? null),
    [box.x + 3, box.x + box.width - 3].map((x) => ({ x, y: box.y + box.height / 2 })),
  );
}

async function solvesTodaysGuesswork(page: Page, guesses: (answer: string, wrong: string[]) => string[]) {
  const today = await todaysGuesswork(page);
  await saveProgressViaApi(page, "word-guess", today.date, { guesses: guesses(today.answer, today.wrongGuesses) });
}

test("someone following nobody is led to add and invite friends; a first follow brings the board first, focusing the answer", async ({
  browser,
  page,
}) => {
  const samsPhone = await browser.newPage({ viewport: PHONE });
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  await startFriendsAs(page, "Alex");
  const sections = page.getByRole("main").getByRole("heading", { level: 2 });

  await expect(sections).toHaveText(["Add friends to see how you compare", "Your friend code"]);
  await expect(page.getByRole("button", { name: "Invite a friend" })).toBeVisible();

  await page.getByRole("textbox", { name: "Your friend's code" }).fill(samsCode);
  await page.getByRole("textbox", { name: "Your friend's code" }).press("Enter");

  await expect(sections).toHaveText(["This week", "Add a friend", "Your friend code"]);
  await expect(page.getByText("You're following Sam.")).toBeFocused();
  await expect(standings(page)).toHaveText(["–You (your own row): 0 done this week0", "–Sam: 0 done this week0"]);
  await expect(page.getByRole("button", { name: "Invite a friend" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Following · 1" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);
  await samsPhone.close();
});

test("two friends who both solved today see each other on the week's board, all games and Guesswork's", async ({
  browser,
  page,
}) => {
  const samsPhone = await browser.newPage({ viewport: PHONE });
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  await startFriendsAs(page, "Alex");
  await page.getByRole("textbox", { name: "Your friend's code" }).fill(samsCode);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(page.getByText("You're following Sam.")).toBeVisible();
  await solvesTodaysGuesswork(samsPhone, (answer) => [answer]);
  await solvesTodaysGuesswork(page, (answer, [wrong]) => [wrong!, answer]);

  await page.goto("/friends");

  await expect(standings(page)).toHaveText(["1You (your own row): 1 done this week1", "1Sam: 1 done this week1"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);

  await page.getByRole("link", { name: "Guesswork" }).click();

  await expect(page).toHaveURL(/\/friends\?game=word-guess$/);
  await expect(page.getByRole("heading", { name: "Guesswork this week" })).toBeVisible();
  await expect(standings(page)).toHaveText([/^1You.*1-day streak1$/, /^1Sam.*1-day streak1$/]);
  await samsPhone.close();
});

test("the board's game icons are named by tooltips that show in full, not clipped by the row that scrolls", async ({
  browser,
  page,
  isMobile,
}) => {
  test.skip(isMobile, "tooltips show for a mouse or keyboard");
  const samsPhone = await browser.newPage();
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  await startFriendsAs(page, "Alex");
  await page.getByRole("textbox", { name: "Your friend's code" }).fill(samsCode);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(page.getByText("You're following Sam.")).toBeVisible();

  await page.waitForFunction(() => "__reactRouterDataRouter" in window);
  const drawn: (string | null)[][] = [];
  for (const width of [PHONE.width, 1024]) {
    // oxlint-disable-next-line no-await-in-loop -- one width after the other
    await page.setViewportSize({ width, height: PHONE.height });
    for (const game of ["Guesswork", "Number Cross"]) {
      // oxlint-disable-next-line no-await-in-loop -- one tooltip at a time
      await page.getByRole("link", { name: game }).hover();
      // oxlint-disable-next-line no-await-in-loop -- one tooltip at a time
      drawn.push(await edgesDrawnOf(page, game));
    }
  }

  expect(drawn).toEqual([
    ["Guesswork", "Guesswork"],
    ["Number Cross", "Number Cross"],
    ["Guesswork", "Guesswork"],
    ["Number Cross", "Number Cross"],
  ]);
  await samsPhone.close();
});
