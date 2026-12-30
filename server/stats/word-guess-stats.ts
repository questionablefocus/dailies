import { isFinished as isFinishedOutcome } from "../../games/word-guess/game";
import { MAX_GUESSES } from "../../games/word-guess/puzzle";
import type { PlaySummaryOf } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";
import { countIn, type PuzzleTally } from "./puzzle-tally";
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

const isFinished = (play: WordGuessPlay) => play.status === "finished";
const isSolved = (play: WordGuessPlay) => play.outcome.solved;

export const wordGuessStats: GameStats<"word-guess", WordGuessPlayerStats, WordGuessPuzzleStats> = {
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

  puzzleTally(outcome): PuzzleTally {
    if (!isFinishedOutcome(outcome)) return {};
    return { finished: 1, solved: outcome.solved ? 1 : 0, [guessBucketKey(bucketOf(outcome))]: 1 };
  },

  puzzleStats(tally) {
    const finished = countIn(tally, "finished");
    const guessDistribution = emptyGuessDistribution();
    for (const bucket of Object.keys(guessDistribution))
      guessDistribution[bucket] = countIn(tally, guessBucketKey(bucket));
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
  const distribution: GuessDistribution = {};
  for (let guess = 1; guess <= MAX_GUESSES; guess += 1) distribution[String(guess)] = 0;
  distribution.X = 0;
  return distribution;
}

/** The guess that solved a finished play, or `"X"` when the answer wasn't found. */
function bucketOf({ solved, guesses }: WordGuessPlay["outcome"]): string {
  return solved ? String(guesses) : "X";
}

function guessBucketKey(bucket: string): string {
  return `guesses:${bucket}`;
}
