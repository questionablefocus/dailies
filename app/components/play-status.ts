import { findMilestone } from "../../games/anagram/milestones";
import type { AnagramOutcome } from "../../games/anagram/outcome";
import type { GameSlug } from "../../games/catalog";
import type { WordGuessOutcome } from "../../games/word-guess/game";
import { MAX_GUESSES } from "../../games/word-guess/puzzle";

/** What a page needs to know about a player's play of one puzzle. */
export interface PlayOfPuzzle {
  status: "in_progress" | "finished";
  outcome: unknown;
}

export type PlayState = "not-started" | "in-progress" | "done";

export interface PlayStatus {
  state: PlayState;
  /** "Play", "In progress" or "Done". */
  label: string;
  /** How far the player got, such as "3 of 6 guesses" or "Solved in 4". */
  detail?: string;
}

const NOT_STARTED: PlayStatus = { state: "not-started", label: "Play" };

/** Describes a player's play of a puzzle in words, for cards and lists. */
export function describePlay(game: GameSlug, play: PlayOfPuzzle | null | undefined): PlayStatus {
  if (!play) return NOT_STARTED;
  return game === "word-guess" ? describeGuessworkPlay(play) : describeWordsmithPlay(play);
}

function describeGuessworkPlay(play: PlayOfPuzzle): PlayStatus {
  const { solved, guesses } = play.outcome as WordGuessOutcome;
  if (play.status === "in_progress") return inProgress(`${guesses} of ${MAX_GUESSES} guesses`);
  return done(solved ? `Solved in ${guesses}` : "Missed it");
}

function describeWordsmithPlay(play: PlayOfPuzzle): PlayStatus {
  const { milestone, words } = play.outcome as AnagramOutcome;
  const detail = `${findMilestone(milestone).name} · ${words} ${words === 1 ? "word" : "words"}`;
  return milestone === "every-word" ? done(detail) : inProgress(detail);
}

const inProgress = (detail: string): PlayStatus => ({ state: "in-progress", label: "In progress", detail });
const done = (detail: string): PlayStatus => ({ state: "done", label: "Done", detail });
