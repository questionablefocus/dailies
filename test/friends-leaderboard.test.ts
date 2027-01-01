import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameSlug } from "../games/catalog";
import { boardFor } from "../server/friends/leaderboard";
import { earliestDateOnEarth } from "../server/players/local-date";
import { accountPlayerId } from "../server/players/players";
import { createServices } from "../server/services";
import { Browser, onTheRealClock } from "./browser";
import { guessworkPlays, targetPlays } from "./fixture-plays";
import { inFriendsAs, mainText } from "./friends";
import { day, noonOn, solvedOnTheirDays } from "./standings";
import { type ProgressOn, publishFixturePuzzle, visibleText } from "./support";
import { watchD1 } from "./watch-d1";

type InFriends = Awaited<ReturnType<typeof inFriendsAs>>;

/**
 * The earliest date on Earth, with its Guesswork and Target published: signing in needs the real clock, and it's always
 * today at UTC−12, where the board's viewers here live, so it's always in their week.
 */
async function theEarliestDatePublished(): Promise<string> {
  const date = earliestDateOnEarth(new Date());
  await Promise.all([publishFixturePuzzle("word-guess", date), publishFixturePuzzle("target", date)]);
  return date;
}

const AT_THE_EARLIEST_DATE = { timeZone: "Etc/GMT+12" };

async function solves(person: InFriends, game: GameSlug, date: string, progress: ProgressOn) {
  const saved = await person.browser.saveProgress(game, date, progress(date), date);
  if (saved.status !== 200) throw new Error(`The save failed with ${saved.status}: ${await saved.text()}`);
}

/** The board's heading and its rows, as text. */
async function boardOf(person: InFriends, search = "") {
  const html = await person.browser.page(`/friends${search}`);
  const rows = html.match(/<ol aria-label="Standings this week".*?<\/ol>/s)?.[0] ?? "";
  return { heading: mainText(html).split(" Puzzles done")[0], rows: visibleText(rows) };
}

afterEach(() => vi.restoreAllMocks());

describe("the Friends board", () => {
  beforeEach(onTheRealClock);

  it("asks someone who follows nobody to add friends, with no board, and reads no standings for one", async () => {
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const d1 = watchD1();

    const html = await alex.browser.page("/friends");

    expect(mainText(html)).toContain("Add friends to see how you compare");
    expect(mainText(html)).not.toContain("This week");
    expect(html).not.toContain("Standings this week");
    expect(d1.count()).toBeGreaterThan(0);
    expect(d1.queriesMatching(/player_standings/)).toEqual([]);
  });

  it("ranks you and the people you follow by this week's puzzles done on their day, across every game", async () => {
    const first = await theEarliestDatePublished();
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    await alex.follow(sam.code);
    await alex.follow(bea.code);
    await solves(sam, "word-guess", first, guessworkPlays.solvedInOne);
    await solves(sam, "target", first, targetPlays.solvedOnPar);
    await solves(alex, "word-guess", first, guessworkPlays.solvedInTwo);

    const { heading, rows } = await boardOf(alex);

    expect(heading).toContain("This week");
    expect(rows).toBe("1 Sam : 2 done this week 2 2 You (your own row): 1 done this week 1 – Bea : 0 done this week 0");
  });

  it("shows one game's board, named, with its current streaks, at /friends?game= in any case", async () => {
    const first = await theEarliestDatePublished();
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await solves(sam, "target", first, targetPlays.solvedOnPar);
    await solves(alex, "word-guess", first, guessworkPlays.solvedInTwo);

    const { heading, rows } = await boardOf(alex, "?game=Target");

    expect(heading).toContain("Target this week");
    expect(rows).toBe("1 Sam : 1 done this week 1-day streak 1 – You (your own row): 0 done this week 0");
  });

  it("sends a ?game that isn't a game back to every game's board", async () => {
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);

    const response = await alex.browser.request("/friends?game=chess");

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/friends");
  });

  it("reads no board, standings or plays, for someone who hasn't started Friends", async () => {
    const first = await theEarliestDatePublished();
    const browser = new Browser();
    await browser.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
    await browser.saveProgress("word-guess", first, guessworkPlays.solvedInOne(first), first);
    const d1 = watchD1();

    const page = mainText(await browser.page("/friends"));

    expect(page).toContain("Choose the name your friends see");
    expect(d1.count()).toBeGreaterThan(0);
    expect(d1.queriesMatching(/player_standings|FROM plays/)).toEqual([]);
  });
});

/** Your streak on your row and on your stats page, for days solved in the order given, on `today`. */
async function yourStreaks(accountId: string, offsets: number[], today: number) {
  const player = accountPlayerId(accountId);
  await solvedOnTheirDays(player, offsets);
  const { stats } = createServices(env);
  const viewer = { accountId, displayName: "Alex", today: day(today) };
  const board = await boardFor(stats, [], viewer, "word-guess", noonOn(day(today)));
  const statsPage = await stats.forPlayer(player, day(today));
  return {
    onYourRow: board.rows[0]!.streak,
    onYourStatsPage: statsPage.find((game) => game.game === "word-guess")?.currentStreak,
  };
}

describe("your own row", () => {
  // Through the application services, as sign-in can't move the clock between days.
  const ACCOUNT = "own-row";
  const you = accountPlayerId(ACCOUNT);
  const viewerOn = (today: string) => ({ accountId: ACCOUNT, displayName: "Alex", today });

  it("matches your stats page's current streak, judged by your own today", async () => {
    await solvedOnTheirDays(you, [0, 1]);
    const { stats } = createServices(env);

    // Today open with yesterday played; then, far east, the day after a missed one, though friends still see it.
    const stillOpen = await boardFor(stats, [], viewerOn(day(2)), "word-guess", noonOn(day(2)));
    const afterAMissedDay = await boardFor(stats, [], viewerOn(day(3)), "word-guess", noonOn(day(2)));
    const statsPages = await Promise.all([day(2), day(3)].map((today) => stats.forPlayer(you, today)));

    expect(stillOpen.rows[0]?.streak).toBe(2);
    expect(afterAMissedDay.rows[0]?.streak).toBe(0);
    expect(statsPages.map((page) => page.find((game) => game.game === "word-guess")?.currentStreak)).toEqual([2, 0]);
  });

  // Today is the 10th; a day dated after it (the 11th) was saved on a device further east, and your home and stats
  // pages don't count it yet.
  it.each([
    ["today not done yet", [6, 7, 8, 10], 3],
    ["today done", [7, 8, 9, 10], 3],
    ["yesterday missed", [6, 7, 10], 0],
    ["today done after the later day, so your standing took it late", [6, 7, 8, 10, 9], 4],
  ])("matches your stats page with a day after your today, %s", async (_, offsets, streak) => {
    expect(await yourStreaks(`ahead-${offsets.join("-")}`, offsets, 9)).toEqual({
      onYourRow: streak,
      onYourStatsPage: streak,
    });
  });

  it("shows a long streak behind a day after your today as the 12 days its record holds", async () => {
    // 16 days up to yesterday (the 21st is today, not done yet), then the 22nd from a device further east.
    const sixteenDays = Array.from({ length: 16 }, (_, index) => 4 + index);

    expect(await yourStreaks("ahead-of-a-long-streak", [...sixteenDays, 21], 20)).toEqual({
      onYourRow: 12,
      onYourStatsPage: 16,
    });
  });

  it("reads no plays, however long your history, only everyone's standings", async () => {
    await solvedOnTheirDays(you, [0, 1, 2]);
    const d1 = watchD1();

    const board = await boardFor(createServices(env).stats, [], viewerOn(day(2)), "all", noonOn(day(2)));

    expect(board.rows[0]).toMatchObject({ you: true, done: 3 });
    expect(d1.count()).toBeGreaterThan(0);
    expect(d1.queriesMatching(/FROM plays/)).toEqual([]);
  });
});
