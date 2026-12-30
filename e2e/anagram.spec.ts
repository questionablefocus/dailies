import { expect } from "@playwright/test";

import { goalWordsOf } from "../games/anagram/goal-words";
import { milestoneThresholds } from "../games/anagram/milestones";
import { scoreWord } from "../games/anagram/scoring";
import { expectShareButtonCentred, progressSaved, shortDate } from "./support/daily-puzzle";
import {
  currentWord,
  enterWord,
  expectFoundWords,
  feedback,
  openWordsmith,
  progress,
  savedFoundWords,
  shortestWord,
  tapLetters,
  test,
} from "./support/wordsmith";

test("today's puzzle is shown with its date, not its number", async ({ page, today }) => {
  const title = `Wordsmith · ${shortDate(today.date)}`;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page).toHaveTitle(`${title} | Dailies`);
});

test("typing a pangram scores it with the bonus and moves towards the next milestone", async ({ page, today }) => {
  const pangram = today.definition.pangrams[0]!;
  const gettingGoing = milestoneThresholds(today.definition.maxScore)[1]!;
  await expect(progress(page)).toContainText("Score 0");
  await expect(progress(page)).toContainText(`${gettingGoing.points} points to Getting going`);

  await page.keyboard.type(pangram);
  await expect(currentWord(page)).toHaveText(pangram);
  await page.keyboard.press("Enter");

  const goal = goalWordsOf(today.definition).includes(pangram) ? " · 1 of 7" : "";
  await expect(feedback(page)).toHaveText(`Pangram! +${scoreWord(pangram)}${goal}`);
  await expect(currentWord(page)).toHaveText("");
  await expect(progress(page)).toContainText(`Score ${scoreWord(pangram)}`);
});

test("finding every goal word fills in its boxes and finishes the day, and play carries on", async ({
  page,
  today,
}) => {
  // A small phone, where the found words start collapsed.
  await page.setViewportSize({ width: 360, height: 640 });
  const goalWords = goalWordsOf(today.definition);
  const [firstGoalWord = "", ...otherGoalWords] = goalWords;
  const lastGoalWord = otherGoalWords.pop()!;
  const otherWord = today.definition.words.find((word) => !goalWords.includes(word))!;
  const goal = page.getByRole("region", { name: "Goal words" });
  const result = page.getByRole("region", { name: "Result" });
  await expect(goal.getByRole("listitem")).toHaveCount(7);
  await expect(goal.getByText(/letters, not found yet$/)).toHaveCount(7);

  await enterWord(page, firstGoalWord);
  await expect(feedback(page)).toHaveText(new RegExp(`! \\+${scoreWord(firstGoalWord)} · 1 of 7$`));
  await expect(goal.getByText(`${firstGoalWord}, found`)).toBeAttached();
  await expect(goal).toContainText("Goal words: 1 of 7");
  await expect(result).toHaveCount(0);
  for (const word of otherGoalWords) {
    // oxlint-disable-next-line no-await-in-loop -- words are found one after another
    await enterWord(page, word);
  }
  const saved = progressSaved(page, today.date);
  await enterWord(page, lastGoalWord);

  await expect(feedback(page)).toHaveText(`All 7 goal words: done! +${scoreWord(lastGoalWord)}`);
  await expect(result).toContainText("Done!");
  await expect(goal).toContainText("Goal words: 7 of 7");
  await expect(page.getByRole("button", { name: "Enter" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await saved;
  await enterWord(page, otherWord);
  await expect(feedback(page)).toContainText(`+${scoreWord(otherWord)}`);
  await expectFoundWords(page, true, [...goalWords, otherWord]);
  await expect.poll(() => savedFoundWords(page, today.date)).toContain(otherWord);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Wordsmith/ }).first()).toContainText("Done");
});

test("tapping letters finds a word and lists it", async ({ page, today, isMobile }) => {
  const word = shortestWord(today.definition);

  await tapLetters(page, word);
  await expect(currentWord(page)).toHaveText(word);
  await page.getByRole("button", { name: "Enter" }).click();

  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);
  await expectFoundWords(page, isMobile, [word]);
});

test("a word that isn't accepted explains why and scores nothing", async ({ page, today }) => {
  const { letters } = today.definition;
  const missingLetter = [..."abcdefghijklmnopqrstuvwxyz"].find((letter) => !letters.includes(letter))!;

  await enterWord(page, letters[0]!.repeat(5));
  await expect(feedback(page)).toHaveText("Not in the word list");

  await enterWord(page, letters.slice(0, 3).join(""));
  await expect(feedback(page)).toHaveText("Too short: words need at least 4 letters");

  await enterWord(page, missingLetter + letters.slice(0, 3).join(""));
  await expect(feedback(page)).toHaveText("Uses a letter that isn't in the puzzle");

  await expect(progress(page)).toContainText("Score 0");
});

test("finding the same word twice is rejected", async ({ page, today }) => {
  const word = shortestWord(today.definition);

  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);
  await enterWord(page, word);

  await expect(feedback(page)).toHaveText("Already found");
  await expect(progress(page)).toContainText(`Score ${scoreWord(word)}`);
});

test("delete removes the last letter and shuffle keeps the same letters", async ({ page, today }) => {
  await tapLetters(page, today.definition.letters.slice(0, 3).join(""));
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(currentWord(page)).toHaveText(today.definition.letters.slice(0, 2).join(""));

  await page.getByRole("button", { name: "Shuffle" }).click();

  const tiles = await page.getByRole("group", { name: "Letters" }).getByRole("button").allTextContents();
  expect(tiles.toSorted()).toEqual(today.definition.letters.toSorted());
});

test("a physical Delete or Backspace removes the last letter", async ({ page, today }) => {
  await page.keyboard.type(today.definition.letters.slice(0, 3).join(""));
  await page.keyboard.press("Delete");
  await expect(currentWord(page)).toHaveText(today.definition.letters.slice(0, 2).join(""));

  await page.keyboard.press("Backspace");
  await expect(currentWord(page)).toHaveText(today.definition.letters.slice(0, 1).join(""));
});

test("a letter typed with Ctrl or Cmd is left to the browser", async ({ page, today }) => {
  const [letter = ""] = today.definition.letters;
  await page.keyboard.press(`ControlOrMeta+${letter}`);
  await page.keyboard.press(`Alt+${letter}`);
  await page.keyboard.press(letter);

  await expect(currentWord(page)).toHaveText(letter);
});

test("without the Web Share API, sharing copies the result with the puzzle's number and link, and Share stays centred", async ({
  page,
  baseURL,
  context,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "The clipboard fallback is checked on desktop");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, "share"));
  await openWordsmith(page);

  await enterWord(page, shortestWord(today.definition));
  await page.getByRole("button", { name: "Share" }).click();

  await expect(page.getByText("Copied")).toBeVisible();
  await expectShareButtonCentred(page);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`Wordsmith #${today.number} · `);
  expect(copied).toContain(" · 1 word\n");
  expect(copied.endsWith(`\n${baseURL}/anagram/${today.date}`)).toBe(true);
});
