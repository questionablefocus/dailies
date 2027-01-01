import { env } from "cloudflare:workers";

import { type GameSlug, games } from "../games/catalog";
import { createServices } from "../server/services";
import { addDays, type CalendarDate, type DateRange } from "../server/shared/calendar-date";
import { streaksOver } from "../server/stats/streaks";
import {
  guessworkPlays,
  numberCrossPlays,
  sudokuPlays,
  sumStrikePlays,
  targetPlays,
  wordsmithPlays,
} from "./fixture-plays";
import { type ProgressOn, publishFixturePuzzle } from "./support";

/** Days of the standings tests that save through the application services, on any dates: `offset` after 1 March. */
export const day = (offset: number) => addDays("2027-03-01", offset);
export const noonOn = (date: CalendarDate) => new Date(`${date}T12:00:00Z`);
export const weekFrom = (offset: number): DateRange => ({ from: day(offset), to: day(offset + 6) });
export const EVERY_GAME: GameSlug[] = games.map(({ slug }) => slug);

/** A solve of each game's fixture puzzle, whatever its date. */
const SOLVES: Record<GameSlug, ProgressOn> = {
  "word-guess": guessworkPlays.solvedInOne,
  anagram: wordsmithPlays.goalWordsOnly,
  target: targetPlays.solvedOnPar,
  "sum-strike": sumStrikePlays.solvedMistakeFree,
  sudoku: sudokuPlays.solved,
  "number-cross": numberCrossPlays.solved,
};

/**
 * Each of `gamesSolved`' puzzles `offsets` days after 1 March solved on its day by `playerId` through the application
 * services (sign-in can't move the clock between days), one after another.
 */
export async function solvedOnTheirDays(
  playerId: string,
  offsets: number[],
  gamesSolved: readonly GameSlug[] = ["word-guess"],
) {
  const { plays } = createServices(env);
  for (const offset of offsets) {
    for (const game of gamesSolved) {
      // oxlint-disable-next-line no-await-in-loop -- one save after another, as a player makes them
      const puzzle = await publishFixturePuzzle(game, day(offset));
      // oxlint-disable-next-line no-await-in-loop -- one save after another, as a player makes them
      await plays.saveProgress({ playerId, puzzle, snapshot: SOLVES[game](day(offset)), localDate: day(offset) });
    }
  }
}

/** A player's Guesswork standing for the Friends board, or undefined if they have none. */
export async function guessworkStanding(playerId: string, week: DateRange, now = new Date()) {
  const standings = await createServices(env).stats.standingsOf([playerId], week, now);
  return standings.get(playerId)?.find((standing) => standing.game === "word-guess");
}

/** What a standing should say, from the days done on their day as the stats page works out a streak. */
export function expectedStanding(days: CalendarDate[], week: DateRange) {
  const lastDate = days.toSorted().at(-1)!;
  return {
    currentStreak: streaksOver(days, lastDate, { todayStillOpen: false }).current,
    doneInTheWeek: days.filter((date) => date >= week.from && date <= week.to).length,
  };
}
