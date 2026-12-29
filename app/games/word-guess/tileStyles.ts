import type { LetterFeedback } from "../../../games/word-guess/evaluation";

/**
 * Guesswork's palette: green for correct, yellow for present, slate grey for absent. White text on green and slate
 * and dark text on yellow keep the letters readable (at least 4.5:1).
 */
export const FEEDBACK_COLOURS: Record<LetterFeedback, string> = {
  correct: "border-green-700 bg-green-700 text-white",
  present: "border-yellow-400 bg-yellow-400 text-slate-900",
  absent: "border-slate-500 bg-slate-500 text-white",
};

export const FEEDBACK_LABELS: Record<LetterFeedback, string> = {
  correct: "correct",
  present: "in the word, wrong place",
  absent: "not in the word",
};

export const TILE_REVEAL_STAGGER_MS = 150;
export const TILE_REVEAL_DURATION_MS = 450;
