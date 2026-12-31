import { beforeEach, describe, expect, it, vi } from "vitest";

import { PLAYER_COOKIE } from "../server/players/player-cookie";
import { Browser, onTheRealClock } from "./browser";
import { daysFromToday, fixtureAnswerOn, publishFixturePuzzle } from "./support";

const TODAY = () => daysFromToday(0);
const YESTERDAY = () => daysFromToday(-1);
const oneGuess = { guesses: ["slate"] };
const twoGuesses = { guesses: ["slate", "brick"] };
/** Today's Guesswork solved, which counts toward the streak when it's made on the puzzle's date. */
const solvedToday = () => ({ guesses: [fixtureAnswerOn(TODAY())] });

beforeEach(async () => {
  onTheRealClock();
  await Promise.all([
    publishFixturePuzzle("word-guess", TODAY()),
    publishFixturePuzzle("word-guess", YESTERDAY()),
    publishFixturePuzzle("anagram", TODAY()),
  ]);
});

/** A device whose player has saved some progress anonymously. */
async function deviceThatPlayed(...plays: [game: "word-guess" | "anagram", date: string, progress: unknown][]) {
  const device = new Browser();
  for (const [game, date, progress] of plays) {
    // oxlint-disable-next-line no-await-in-loop -- one save after another, as a player makes them
    const saved = await device.saveProgress(game, date, progress);
    if (saved.status !== 200) throw new Error(`Could not save ${game} ${date}: HTTP ${saved.status}`);
  }
  return device;
}

/** The tests' clock stands still between requests: moves it on, so later plays are more recent. */
function aMinuteLater(): void {
  vi.setSystemTime(Date.now() + 60_000);
}

async function currentGuessworkStreak(device: Browser): Promise<number> {
  const { games } = await (
    await device.request("/api/v1/me/stats")
  ).json<{
    games: { game: string; currentStreak: number }[];
  }>();
  return games.find((stats) => stats.game === "word-guess")!.currentStreak;
}

describe("signing in claims the device's anonymous player", () => {
  it("keeps the progress made before signing in", async () => {
    const device = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);

    await device.signIn({ email: "ada@example.com" });

    expect(await device.savedProgress("word-guess", TODAY())).toEqual(oneGuess);
  });

  it("gives the device a fresh anonymous player for when it signs out", async () => {
    const device = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    const anonymousPlayer = device.cookie(PLAYER_COOKIE);

    await device.signIn({ email: "ada@example.com" });

    expect(device.cookie(PLAYER_COOKIE)).toMatch(/^[0-9A-Z]{26}$/);
    expect(device.cookie(PLAYER_COOKIE)).not.toBe(anonymousPlayer);
  });
});

describe("a second device signing in to the account", () => {
  it("sees the first device's play, and the first device sees its moves", async () => {
    const phone = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    await phone.signIn({ email: "ada@example.com" });
    const laptop = new Browser();

    await laptop.signIn({ email: "ada@example.com" });
    const onTheLaptop = await laptop.savedProgress("word-guess", TODAY());
    await laptop.saveProgress("word-guess", TODAY(), twoGuesses);

    expect(onTheLaptop).toEqual(oneGuess);
    expect(await phone.savedProgress("word-guess", TODAY())).toEqual(twoGuesses);
  });

  it("brings its own anonymous plays to the account, which counts them in the streak", async () => {
    const phone = await deviceThatPlayed(["word-guess", YESTERDAY(), oneGuess]);
    await phone.signIn({ email: "ada@example.com" });
    const laptop = await deviceThatPlayed(
      ["word-guess", TODAY(), solvedToday()],
      ["anagram", TODAY(), { foundWords: ["acre"] }],
    );

    await laptop.signIn({ email: "ada@example.com" });

    expect(await phone.savedProgress("word-guess", TODAY())).toEqual(solvedToday());
    expect(await phone.savedProgress("anagram", TODAY())).toEqual({ foundWords: ["acre"], bonusWords: [] });
    expect(await phone.savedProgress("word-guess", YESTERDAY())).toEqual(oneGuess);
    expect(await currentGuessworkStreak(phone)).toBe(1);
  });

  it("keeps, of two plays of one puzzle, the one that counts toward the streak, even if it's older", async () => {
    const laptop = await deviceThatPlayed(["word-guess", TODAY(), solvedToday()]);
    aMinuteLater();
    const phone = await deviceThatPlayed(["word-guess", TODAY(), twoGuesses]);
    await phone.signIn({ email: "ada@example.com" });

    await laptop.signIn({ email: "ada@example.com" });

    expect(await phone.savedProgress("word-guess", TODAY())).toEqual(solvedToday());
    expect(await currentGuessworkStreak(phone)).toBe(1);
  });

  it("keeps, of two plays of one puzzle that don't count, the more recent one", async () => {
    const phone = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    await phone.signIn({ email: "ada@example.com" });
    aMinuteLater();
    const laptop = await deviceThatPlayed(["word-guess", TODAY(), twoGuesses]);

    await laptop.signIn({ email: "ada@example.com" });

    expect(await phone.savedProgress("word-guess", TODAY())).toEqual(twoGuesses);
  });

  it("counts the play it gave up in everyone's puzzle stats, but not as the account's", async () => {
    const phone = await deviceThatPlayed(["word-guess", TODAY(), solvedToday()]);
    await phone.signIn({ email: "ada@example.com" });
    const laptop = await deviceThatPlayed(["word-guess", TODAY(), twoGuesses]);
    await laptop.signIn({ email: "ada@example.com" });

    const answer = await (
      await laptop.request(`/api/v1/games/word-guess/puzzles/${TODAY()}/stats`)
    ).json<{
      stats: { players: number };
      yourOutcome: { solved: boolean };
    }>();

    expect(answer.stats.players).toBe(2);
    expect(answer.yourOutcome.solved).toBe(true);
  });
});

describe("a player another account owns", () => {
  it("isn't handed over when someone else signs in with its cookie", async () => {
    const device = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    const adasAnonymousPlayer = device.cookie(PLAYER_COOKIE)!;
    await device.signIn({ email: "ada@example.com" });
    await device.signOut();

    device.setCookie(PLAYER_COOKIE, adasAnonymousPlayer);
    await device.signIn({ email: "grace@example.com" });
    const gracesProgress = await device.savedProgress("word-guess", TODAY());
    const adasDevice = new Browser();
    await adasDevice.signIn({ email: "ada@example.com" });

    expect(gracesProgress).toBeNull();
    expect(await adasDevice.savedProgress("word-guess", TODAY())).toEqual(oneGuess);
  });
});

describe("an old cookie for a player the account claimed", () => {
  it("can't read or write the account's plays while signed out", async () => {
    const device = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    const anonymousPlayer = device.cookie(PLAYER_COOKIE)!;
    await device.signIn({ email: "ada@example.com" });
    const elsewhere = new Browser();
    elsewhere.setCookie(PLAYER_COOKIE, anonymousPlayer);

    const seenElsewhere = await elsewhere.savedProgress("word-guess", TODAY());
    await elsewhere.saveProgress("word-guess", TODAY(), twoGuesses);

    expect(seenElsewhere).toBeNull();
    expect(await device.savedProgress("word-guess", TODAY())).toEqual(oneGuess);
  });
});

describe("signing out", () => {
  it("returns the device to a fresh anonymous player, whose plays aren't the account's", async () => {
    const device = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    await device.signIn({ email: "ada@example.com" });
    const playerWhileSignedIn = device.cookie(PLAYER_COOKIE);

    await device.signOut();
    const signedOutProgress = await device.savedProgress("word-guess", TODAY());
    await device.saveProgress("word-guess", TODAY(), twoGuesses);
    const adasOtherDevice = new Browser();
    await adasOtherDevice.signIn({ email: "ada@example.com" });

    expect(device.cookie(PLAYER_COOKIE)).not.toBe(playerWhileSignedIn);
    expect(signedOutProgress).toBeNull();
    expect(await adasOtherDevice.savedProgress("word-guess", TODAY())).toEqual(oneGuess);
  });

  it("of all apps also returns the device to a fresh anonymous player", async () => {
    const device = await deviceThatPlayed(["word-guess", TODAY(), oneGuess]);
    await device.signIn({ email: "ada@example.com" });

    await device.signOut({ ofAllApps: true });

    expect(await device.savedProgress("word-guess", TODAY())).toBeNull();
  });
});
