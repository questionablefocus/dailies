import { beforeEach, describe, expect, it } from "vitest";

import type { GameSlug } from "../games/rules";
import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { Browser, onTheRealClock } from "./browser";
import { guessworkPlays, targetPlays, wordsmithPlays } from "./fixture-plays";
import { inFriendsAs } from "./friends";
import {
  daysFromToday,
  type ProgressOn,
  publishFixturePuzzle,
  type RequestOptions,
  requestUntilRefused,
} from "./support";

const { FRIENDS_READS_PER_ACCOUNT, FRIENDS_READS_PER_ADDRESS } = RATE_LIMITS;

beforeEach(onTheRealClock);

type InFriends = Awaited<ReturnType<typeof inFriendsAs>>;

function friendsResults(browser: Browser, game: GameSlug, date: string, init?: RequestOptions): Promise<Response> {
  return browser.request(`/api/v1/games/${game}/puzzles/${date}/friends`, init);
}

async function plays(person: InFriends, game: GameSlug, date: string, progress: ProgressOn) {
  const saved = await person.browser.saveProgress(game, date, progress(date));
  if (!saved.ok) throw new Error(`The save failed with ${saved.status}: ${await saved.text()}`);
}

async function friendsListedFor(person: InFriends, game: GameSlug, date: string) {
  const response = await friendsResults(person.browser, game, date);
  expect(response.status).toBe(200);
  return (await response.json<{ friends: unknown[] }>()).friends;
}

describe("friends' results for a puzzle", () => {
  it("are only for someone signed in", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("word-guess", today);

    const response = await friendsResults(new Browser(), "word-guess", today);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "sign_in_required" });
  });

  it("wait until your own play counts, so nobody sees a friend's result first", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("word-guess", today);
    const alex = await inFriendsAs("Alex");

    const beforePlaying = await friendsResults(alex.browser, "word-guess", today);
    await plays(alex, "word-guess", today, guessworkPlays.threeGuesses);
    const whilePlaying = await friendsResults(alex.browser, "word-guess", today);
    await plays(alex, "word-guess", today, guessworkPlays.solvedInFour);
    const onceSolved = await friendsResults(alex.browser, "word-guess", today);

    expect(beforePlaying.status).toBe(403);
    expect(await beforePlaying.json()).toEqual({ error: "finish_first" });
    expect(whilePlaying.status).toBe(403);
    expect(onceSolved.status).toBe(200);
    expect(onceSolved.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await onceSolved.json()).toEqual({ friends: [], yourCode: alex.code });
  });

  it("list only the people you follow: finished first, then playing, then not played, by name within each", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("word-guess", today);
    const alex = await inFriendsAs("Alex");
    const [sam, ann, bea, cy, eve] = await Promise.all([
      inFriendsAs("Sam"),
      inFriendsAs("Ann"),
      inFriendsAs("Bea"),
      inFriendsAs("Cy"),
      inFriendsAs("Eve"),
    ]);
    await Promise.all([sam, ann, bea, cy].map((friend) => alex.follow(friend.code)));
    await eve.follow(alex.code);
    await plays(sam, "word-guess", today, guessworkPlays.solvedInTwo);
    await plays(ann, "word-guess", today, guessworkPlays.lost);
    await plays(bea, "word-guess", today, guessworkPlays.oneGuess);
    await plays(eve, "word-guess", today, guessworkPlays.solvedInOne);
    await plays(alex, "word-guess", today, guessworkPlays.solvedInOne);

    expect(await friendsListedFor(alex, "word-guess", today)).toEqual([
      {
        id: ann.publicId,
        name: "Ann",
        play: { status: "finished", onTheDay: true, outcome: { solved: false, guesses: 6 } },
      },
      {
        id: sam.publicId,
        name: "Sam",
        play: { status: "finished", onTheDay: true, outcome: { solved: true, guesses: 2 } },
      },
      { id: bea.publicId, name: "Bea", play: { status: "in_progress", onTheDay: false } },
      { id: cy.publicId, name: "Cy", play: null },
    ]);
  });

  it("give no outcome for a play in progress, such as a Target play started but not solved", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("target", today);
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await plays(sam, "target", today, targetPlays.startedNotSolved);
    await plays(alex, "target", today, targetPlays.solvedOnPar);

    expect(await friendsListedFor(alex, "target", today)).toEqual([
      { id: sam.publicId, name: "Sam", play: { status: "in_progress", onTheDay: false } },
    ]);
  });

  it("give only what a finished play's summary reads, such as a Wordsmith play's milestone and words", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("anagram", today);
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await plays(sam, "anagram", today, wordsmithPlays.goalWordsOnly);
    await plays(alex, "anagram", today, wordsmithPlays.goalWordsOnly);

    expect(await friendsListedFor(alex, "anagram", today)).toEqual([
      {
        id: sam.publicId,
        name: "Sam",
        play: { status: "finished", onTheDay: true, outcome: { milestone: "lexicon", words: 7 } },
      },
    ]);
  });

  it("show a friend's play made signed out on another device once they sign in there", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("word-guess", today);
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await plays(alex, "word-guess", today, guessworkPlays.solvedInOne);
    const samsPhone = new Browser();
    expect((await samsPhone.saveProgress("word-guess", today, guessworkPlays.solvedInTwo(today))).ok).toBe(true);

    const beforeSigningIn = await friendsListedFor(alex, "word-guess", today);
    await samsPhone.signIn({ email: sam.email });

    expect(beforeSigningIn).toEqual([{ id: sam.publicId, name: "Sam", play: null }]);
    expect(await friendsListedFor(alex, "word-guess", today)).toEqual([
      {
        id: sam.publicId,
        name: "Sam",
        play: { status: "finished", onTheDay: true, outcome: { solved: true, guesses: 2 } },
      },
    ]);
  });

  // Signing in runs on the real clock, so the earliest day before today with a puzzle for every run is 3 days ago, in the
  // free week: Access opens archive puzzles alike, and these answers don't tell the two apart.
  it("work for an earlier day's puzzle, a play finished after its day not counting as on the day", async () => {
    const earlierDay = daysFromToday(-3);
    await publishFixturePuzzle("word-guess", earlierDay);
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await plays(sam, "word-guess", earlierDay, guessworkPlays.solvedInTwo);

    const beforeAlexPlays = await friendsResults(alex.browser, "word-guess", earlierDay);
    await plays(alex, "word-guess", earlierDay, guessworkPlays.solvedInFour);

    expect(beforeAlexPlays.status).toBe(403);
    expect(await friendsListedFor(alex, "word-guess", earlierDay)).toEqual([
      {
        id: sam.publicId,
        name: "Sam",
        play: { status: "finished", onTheDay: false, outcome: { solved: true, guesses: 2 } },
      },
    ]);
  });

  it("answer a puzzle that isn't published as Access does", async () => {
    const alex = await inFriendsAs("Alex");

    const response = await friendsResults(alex.browser, "word-guess", daysFromToday(0));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_available" });
  });

  it("count against the Friends reads limit, refusing past it with rate_limited", async () => {
    const today = daysFromToday(0);
    await publishFixturePuzzle("word-guess", today);
    const alex = await inFriendsAs("Alex");
    await plays(alex, "word-guess", today, guessworkPlays.solvedInOne);

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_READS_PER_ACCOUNT.limit + 1, () =>
      friendsResults(alex.browser, "word-guess", today),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_READS_PER_ACCOUNT.limit);
    expect(refusal?.status).toBe(429);
    expect(refusal?.headers.get("Retry-After")).toBe("60");
    expect(await refusal?.json()).toEqual({ error: "rate_limited" });
  });

  it("don't count reads another site asks for against the address, as for Friends pages", async () => {
    const browser = new Browser();
    const ask = (site: string) => () =>
      friendsResults(browser, "word-guess", daysFromToday(0), { headers: { "Sec-Fetch-Site": site } });

    const { refusal: refusedFromAnotherSite } = await requestUntilRefused(
      2 * FRIENDS_READS_PER_ADDRESS.limit + 1,
      ask("cross-site"),
    );
    const { letThrough, refusal } = await requestUntilRefused(
      2 * FRIENDS_READS_PER_ADDRESS.limit + 1,
      ask("same-origin"),
    );

    expect(refusedFromAnotherSite).toBeUndefined();
    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_READS_PER_ADDRESS.limit);
    expect(refusal?.status).toBe(429);
  });
});
