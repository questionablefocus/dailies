import type { WordGuessOutcome } from "../../games/word-guess/game";
import { MAX_GUESSES } from "../../games/word-guess/puzzle";
import type { CalendarDate } from "../shared/calendar-date";
import type { GameStats, StatsPlay } from "./game-stats";
import { percentage } from "./numbers";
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

type WordGuessPlay = StatsPlay<WordGuessOutcome>;

const isFinished = (play: WordGuessPlay) => play.status === "finished";
const isSolved = (play: WordGuessPlay) => play.outcome.solved;

export const wordGuessStats: GameStats<WordGuessOutcome, WordGuessPlayerStats, WordGuessPuzzleStats> = {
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

  puzzleStats(plays) {
    const finished = plays.filter(isFinished);
    const guessDistribution = guessDistributionOf(finished);
    return {
      solveRate: percentage(finished.filter(isSolved).length, finished.length),
      guessDistribution,
      guessDistributionShare: Object.fromEntries(
        Object.entries(guessDistribution).map(([guesses, count]) => [guesses, percentage(count, finished.length)]),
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
  const distribution: GuessDistribution = {};
  for (let guess = 1; guess <= MAX_GUESSES; guess += 1) distribution[String(guess)] = 0;
  distribution.X = 0;
  for (const play of finished) {
    const { solved, guesses } = play.outcome;
    const bucket = solved ? String(guesses) : "X";
    distribution[bucket] = (distribution[bucket] ?? 0) + 1;
  }
  return distribution;
}
