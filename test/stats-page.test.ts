import { beforeEach, describe, expect, it } from "vitest";

import type { GameSlug } from "../games/catalog";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  newPlayer,
  publishFixturePuzzle,
  requestAsPlayer,
  visibleText,
} from "./support";

/** A play of a puzzle, given the puzzle's date: each day has its own fixture answer and letters. */
type ProgressOn = (date: string) => unknown;

const solvedInTwo: ProgressOn = (date) => ({ guesses: ["slate", fixtureAnswerOn(date)] });
const solvedInFour: ProgressOn = (date) => ({ guesses: ["slate", "pious", "house", fixtureAnswerOn(date)] });
const lost: ProgressOn = () => ({ guesses: ["slate", "pious", "house", "plant", "mouse", "light"] });

/** Fixture Wordsmith puzzles: the pangram alone reaches "Wordy" (14 points); two short words reach "Getting going". */
const pangramOnly: ProgressOn = (date) => ({ foundWords: fixtureAnagramPuzzleOn(date).pangrams });
const twoShortWords: ProgressOn = () => ({ foundWords: ["acre", "care"] });

type Player = Awaited<ReturnType<typeof newPlayer>>;

/** Plays one puzzle per day on its day, `progresses[0]` the oldest, finishing with today's. */
async function playDailyUpToToday(player: Player, game: GameSlug, progresses: readonly ProgressOn[]) {
  await player.playEachOnTheDay(
    game,
    progresses.map((progress, index) => {
      const date = daysFromToday(index - progresses.length + 1);
      return { date, progress: progress(date) };
    }),
  );
}

function sectionText(html: string, game: GameSlug): string {
  const section = html.match(new RegExp(`<section aria-labelledby="${game}-stats".*?</section>`, "s"))?.[0];
  if (section === undefined) throw new Error(`No stats section for ${game}`);
  return visibleText(section);
}

beforeEach(async () => {
  const dates = [0, 1, 2].map((days) => daysFromToday(-days));
  await Promise.all(
    dates.flatMap((date) => [publishFixturePuzzle("word-guess", date), publishFixturePuzzle("anagram", date)]),
  );
});

describe("stats page", () => {
  it("tells a new player their stats will appear once they play", async () => {
    const player = await newPlayer();

    const text = visibleText(await player.page("/stats"));

    expect(text).toContain("Your stats");
    expect(text).toContain("No stats yet Play today's puzzles and your streaks and stats will show up here.");
    expect(text).toContain("Play Guesswork Play Wordsmith");
  });

  it("shows Guesswork streaks, wins and the guess distribution", async () => {
    const player = await newPlayer();
    await playDailyUpToToday(player, "word-guess", [solvedInTwo, lost, solvedInFour]);

    const text = sectionText(await player.page("/stats"), "word-guess");

    expect(text).toContain("Played 3 Current streak 3 Best streak 3");
    expect(text).toContain("Wins 2 Win % 67 Current win streak 1 Best win streak 1");
    expect(text).toContain("Guess distribution 1 0 2 1 3 0 4 1 5 0 6 0 X 1");
  });

  it("shows Wordsmith words, pangrams, best score and milestones reached", async () => {
    const player = await newPlayer();
    await playDailyUpToToday(player, "anagram", [pangramOnly, twoShortWords]);

    const text = sectionText(await player.page("/stats"), "anagram");

    expect(text).toContain("Played 2 Current streak 2 Best streak 2");
    expect(text).toContain("Words found 3 Pangrams 1 Best score 14");
    expect(text).toContain(
      "Puzzles reaching each milestone Getting going 2 On a roll 1 Wordy 1 Wordsmith 0 Lexicon 0 Every word 0",
    );
  });

  it("invites the player to try a game they haven't played yet", async () => {
    const player = await newPlayer();
    await playDailyUpToToday(player, "word-guess", [solvedInTwo]);

    const text = sectionText(await player.page("/stats"), "anagram");

    expect(text).toBe("Wordsmith You haven't played Wordsmith yet. Play today's Wordsmith");
  });

  it("is never cached", async () => {
    const response = await requestAsPlayer("/stats");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
