import type { LetterFeedback } from "../../../games/word-guess/evaluation";

/** Guesswork's palette: blue for correct, orange for present, slate for absent. */
export const FEEDBACK_COLOURS: Record<LetterFeedback, string> = {
  correct: "border-blue-600 bg-blue-600 text-white",
  present: "border-orange-600 bg-orange-600 text-white",
  absent: "border-slate-500 bg-slate-500 text-white",
};

export const FEEDBACK_LABELS: Record<LetterFeedback, string> = {
  correct: "correct",
  present: "in the word, wrong place",
  absent: "not in the word",
};

export const TILE_REVEAL_STAGGER_MS = 150;
export const TILE_REVEAL_DURATION_MS = 450;
