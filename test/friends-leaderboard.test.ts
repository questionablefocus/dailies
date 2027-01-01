import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameSlug } from "../games/catalog";
import { boardFor } from "../server/friends/leaderboard";
import { earliestDateOnEarth } from "../server/players/local-date";
import { accountPlayerId } from "../server/players/players";
import { createServices } from "../server/services";
import { Browser, onTheRealClock } from "./browser";
import { d1With } from "./d1-with";
import { guessworkPlays, targetPlays } from "./fixture-plays";
import { inFriendsAs, mainText } from "./friends";
import { day, noonOn, solvedOnTheirDays } from "./standings";
import { type ProgressOn, publishFixturePuzzle, visibleText } from "./support";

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

describe("the Friends board", () => {
  beforeEach(onTheRealClock);
  afterEach(() => vi.restoreAllMocks());

  it("asks someone who follows nobody to add friends, with no board of games to pick", async () => {
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const page = mainText(await alex.browser.page("/friends"));

    expect(page).toContain("Add friends to see how you compare.");
    expect(page).not.toContain("All games");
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
    expect(rows).toBe(
      "1 Sam : 2 done this week; day streaks: Guesswork 1, Target 1 1 1 2 " +
        "2 You (your own row): 1 done this week; day streaks: Guesswork 1 1 1 " +
        "– Bea : 0 done this week 0",
    );
  });

  it("shows one game's board, named, with its streaks, at /friends?game= in any case", async () => {
    const first = await theEarliestDatePublished();
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await solves(sam, "target", first, targetPlays.solvedOnPar);
    await solves(alex, "word-guess", first, guessworkPlays.solvedInTwo);

    const { heading, rows } = await boardOf(alex, "?game=Target");

    expect(heading).toContain("Target this week");
    expect(rows).toBe("1 Sam : 1 done this week 1-day streak 1 – You (your own row): 0 done this week No streak 0");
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
    const prepared = vi.spyOn(env.DB, "prepare");

    const page = mainText(await browser.page("/friends"));
    const readsOfTheBoard = prepared.mock.calls.filter(([sql]) => /player_standings|\bplays\b/.test(sql));

    expect(page).toContain("Choose the name your friends see");
    expect(prepared).toHaveBeenCalled();
    expect(readsOfTheBoard).toEqual([]);
  });
});

describe("your own row", () => {
  // Through the application services, as sign-in can't move the clock between days.
  const ACCOUNT = "own-row";
  const you = accountPlayerId(ACCOUNT);
  const viewerOn = (today: string) => ({ accountId: ACCOUNT, displayName: "Alex", today });

  it("matches your stats page's current streak, judged by your own today", async () => {
    await solvedOnTheirDays(you, [0, 1]);
    const { stats } = createServices(env);

    // Today open with yesterday played; then, far east, the day after a missed one, though friends still see it.
    const stillOpen = await boardFor(stats, [], viewerOn(day(2)), "all", noonOn(day(2)));
    const afterAMissedDay = await boardFor(stats, [], viewerOn(day(3)), "all", noonOn(day(2)));
    const statsPages = await Promise.all([day(2), day(3)].map((today) => stats.forPlayer(you, today)));

    expect(stillOpen.rows[0]?.streaks).toEqual([{ game: "word-guess", length: 2 }]);
    expect(afterAMissedDay.rows[0]?.streaks).toEqual([]);
    expect(statsPages.map((page) => page.find((game) => game.game === "word-guess")?.currentStreak)).toEqual([2, 0]);
  });

  // Today is the 10th; a day dated after it (the 11th) was saved on a device further east, and your home and stats pages
  // don't count it yet.
  it.each([
    ["today not done yet", [6, 7, 8, 10], 3],
    ["today done", [7, 8, 9, 10], 3],
    ["yesterday missed", [6, 7, 10], 0],
  ])("matches your stats page with a day after your today, %s", async (_, offsets, streak) => {
    const accountId = `ahead-${offsets.join("-")}`;
    const player = accountPlayerId(accountId);
    await solvedOnTheirDays(player, offsets);
    const { stats } = createServices(env);
    const viewer = { accountId, displayName: "Alex", today: day(9) };

    const board = await boardFor(stats, [], viewer, "all", noonOn(day(9)));
    const statsPage = await stats.forPlayer(player, day(9));

    expect(board.rows[0]?.streaks).toEqual(streak > 0 ? [{ game: "word-guess", length: streak }] : []);
    expect(statsPage.find((game) => game.game === "word-guess")?.currentStreak).toBe(streak);
  });

  it("reads no plays, however long your history, only everyone's standings", async () => {
    await solvedOnTheirDays(you, [0, 1, 2]);
    const queriesOfPlays: string[] = [];
    const db = d1With(env.DB, {
      prepare: (sql: string) => {
        if (/\bplays\b/.test(sql)) queriesOfPlays.push(sql);
        return env.DB.prepare(sql);
      },
    });

    const board = await boardFor(createServices({ ...env, DB: db }).stats, [], viewerOn(day(2)), "all", noonOn(day(2)));

    expect(board.rows[0]).toMatchObject({ you: true, done: 3 });
    expect(queriesOfPlays).toEqual([]);
  });
});
