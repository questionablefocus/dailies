import { isFinished as isFinishedOutcome } from "../../games/word-guess/game";
import { MAX_GUESSES } from "../../games/word-guess/puzzle";
import type { PlaySummaryOf } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";
import { countIn } from "./puzzle-tally";
import { streaksOver } from "./streaks";

/** Finished plays by the guess that solved them (`"1"` to `"6"`), or `"X"` when the answer wasn't found. */
export type GuessDistribution = Record<string, number>;

export interface WordGuessPlayerStats {
  finished: number;
  wins: number;
  winPercentage: number;
  guessDistribution: GuessDistribution;
  currentWinStreak: number;
  bestWinStreak: number;
}

export interface WordGuessPuzzleStats {
  solveRate: number;
  guessDistribution: GuessDistribution;
  /** The guess distribution as whole percentages of finished plays. */
  guessDistributionShare: GuessDistribution;
}

type WordGuessPlay = PlaySummaryOf<"word-guess">;

/** The guess that solved a finished play, or `"X"` when the answer wasn't found. */
type GuessBucket = `${number}` | "X";

const GUESS_BUCKETS: readonly GuessBucket[] = [
  ...Array.from({ length: MAX_GUESSES }, (_, index): GuessBucket => `${index + 1}`),
  "X",
];

type WordGuessTallyKey = "finished" | "solved" | `guesses:${GuessBucket}`;

const isFinished = (play: WordGuessPlay) => play.status === "finished";
const isSolved = (play: WordGuessPlay) => play.outcome.solved;

export const wordGuessStats: GameStats<"word-guess", WordGuessPlayerStats, WordGuessPuzzleStats, WordGuessTallyKey> = {
  playerStats(plays, today) {
    const finished = plays.filter(isFinished);
    const wins = finished.filter(isSolved).length;
    const winStreak = winStreakOf(plays, today);
    return {
      finished: finished.length,
      wins,
      winPercentage: percentage(wins, finished.length),
      guessDistribution: guessDistributionOf(finished),
      currentWinStreak: winStreak.current,
      bestWinStreak: winStreak.best,
    };
  },

  countPlay(outcome, count) {
    if (!isFinishedOutcome(outcome)) return;
    count("finished", 1);
    if (outcome.solved) count("solved", 1);
    count(`guesses:${bucketOf(outcome)}`, 1);
  },

  puzzleStats(tally) {
    const finished = countIn(tally, "finished");
    const guessDistribution = emptyGuessDistribution();
    for (const bucket of GUESS_BUCKETS) guessDistribution[bucket] = countIn(tally, `guesses:${bucket}`);
    return {
      solveRate: percentage(countIn(tally, "solved"), finished),
      guessDistribution,
      guessDistributionShare: Object.fromEntries(
        Object.entries(guessDistribution).map(([guesses, count]) => [guesses, percentage(count, finished)]),
      ),
    };
  },
};

/** Consecutive puzzles solved on the day. Losing today's puzzle ends it straight away. */
function winStreakOf(plays: readonly WordGuessPlay[], today: CalendarDate) {
  const daysWon = plays.filter((play) => play.onTheDay && isSolved(play)).map((play) => play.puzzleDate);
  const todayFinished = plays.some((play) => play.puzzleDate === today && isFinished(play));
  return streaksOver(daysWon, today, { todayStillOpen: !todayFinished });
}

function guessDistributionOf(finished: readonly WordGuessPlay[]): GuessDistribution {
  const distribution = emptyGuessDistribution();
  for (const play of finished) {
    const bucket = bucketOf(play.outcome);
    distribution[bucket] = (distribution[bucket] ?? 0) + 1;
  }
  return distribution;
}

function emptyGuessDistribution(): GuessDistribution {
  return Object.fromEntries(GUESS_BUCKETS.map((bucket) => [bucket, 0]));
}

function bucketOf({ solved, guesses }: WordGuessPlay["outcome"]): GuessBucket {
  return solved ? `${guesses}` : "X";
}
