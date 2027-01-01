import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import type { GameSlug } from "../games/catalog";
import { leaderboardFor } from "../server/friends/leaderboard";
import { earliestDateOnEarth } from "../server/players/local-date";
import { accountPlayerId } from "../server/players/players";
import { createServices } from "../server/services";
import { onTheRealClock } from "./browser";
import { guessworkPlays, targetPlays } from "./fixture-plays";
import { inFriendsAs, mainText } from "./friends";
import { day, noonOn, solvedOnTheirDays, weekFrom } from "./standings";
import { type ProgressOn, publishFixturePuzzle } from "./support";

type InFriends = Awaited<ReturnType<typeof inFriendsAs>>;

// Signing in needs the real clock, so everyone here plays the earliest date on Earth, and the board's viewer lives at
// UTC−12, whose today it is, so that date is always in the viewer's week.
const AT_THE_EARLIEST_DATE = { timeZone: "Etc/GMT+12" };
let first: string;

async function publishTheEarliestDate() {
  onTheRealClock();
  first = earliestDateOnEarth(new Date());
  await Promise.all([publishFixturePuzzle("word-guess", first), publishFixturePuzzle("target", first)]);
}

async function solves(person: InFriends, game: GameSlug, progress: ProgressOn) {
  const saved = await person.browser.saveProgress(game, first, progress(first), first);
  if (saved.status !== 200) throw new Error(`The save failed with ${saved.status}: ${await saved.text()}`);
}

async function boardOf(person: InFriends, search = "") {
  const page = mainText(await person.browser.page(`/friends${search}`));
  return page.slice(page.indexOf("This week"), page.indexOf("Your friend code"));
}

describe("the Friends board", () => {
  beforeEach(publishTheEarliestDate);

  it("asks someone who follows nobody to add friends", async () => {
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);

    expect(await boardOf(alex)).toContain("Add friends to see how you compare.");
  });

  it("ranks you and the people you follow by this week's puzzles done on their day, across every game", async () => {
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    await alex.follow(sam.code);
    await alex.follow(bea.code);
    await solves(sam, "word-guess", guessworkPlays.solvedInOne);
    await solves(sam, "target", targetPlays.solvedOnPar);
    await solves(alex, "word-guess", guessworkPlays.solvedInTwo);

    const board = await boardOf(alex);

    expect(board).toMatch(/1 Sam .*2 puzzles done this week.*2 You .*1 puzzle done this week.*– Bea 0/);
  });

  it("shows one game's board, with its streaks, at /friends?game=", async () => {
    const alex = await inFriendsAs("Alex", AT_THE_EARLIEST_DATE);
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await solves(sam, "target", targetPlays.solvedOnPar);
    await solves(alex, "word-guess", guessworkPlays.solvedInTwo);

    const targetBoard = await boardOf(alex, "?game=target");

    expect(targetBoard).toMatch(/1 Sam 1-day streak 1 puzzle done this week.*– You No streak 0/);
  });
});

describe("your own row", () => {
  it("takes your streak by your own today, as your stats page does, not by the earliest date on Earth", async () => {
    // Through the application services, as sign-in can't move the clock: you played 1 March on its day and, far east
    // at UTC+14, it's already 3 March for you, so yesterday went unplayed and your streak is over; a friend looking at
    // the same moment still sees it, as their standing is judged by the earliest date on Earth (2 March).
    const you = accountPlayerId("far-east");
    await solvedOnTheirDays(you, [0]);
    const now = noonOn(day(1));
    const services = createServices(env);

    const board = await leaderboardFor(services, { accountId: "far-east", today: day(2) }, "all", now);
    const asAFriendSeesIt = await services.stats.standingsOf([you], weekFrom(0), now);

    expect(board.rows).toMatchObject([{ you: true, done: 1, streaks: [] }]);
    expect(asAFriendSeesIt.get(you)).toMatchObject([{ currentStreak: 1 }]);
  });
});
