import type { LetterFeedback } from "../../../games/word-guess/evaluation";
import { WORD_LENGTH } from "../../../games/word-guess/puzzle";

/**
 * Guesswork's palette: green for correct, yellow for present, light slate grey for absent. Each also differs in
 * brightness (dark green, bright yellow, mid grey), so they stay apart in greyscale or with colour-blindness, and the
 * text on each meets WCAG AA (white on green, dark on yellow and grey).
 */
export const FEEDBACK_COLOURS: Record<LetterFeedback, string> = {
  correct: "border-green-700 bg-green-700 text-white",
  present: "border-yellow-400 bg-yellow-400 text-slate-900",
  absent: "border-slate-400 bg-slate-400 text-slate-900",
};

/** A letter typed into the current row, before the guess is submitted. */
export const TYPED_TILE = "border-slate-500 bg-white text-slate-900";

export const FEEDBACK_LABELS: Record<LetterFeedback, string> = {
  correct: "correct",
  present: "in the word, wrong place",
  absent: "not in the word",
};

export const TILE_POSITIONS = Array.from({ length: WORD_LENGTH }, (_, position) => position);

export const TILE_REVEAL_STAGGER_MS = 150;
export const TILE_REVEAL_DURATION_MS = 450;
