import { ControlButton } from "~/components/ControlButton";
import { GameButton } from "~/components/GameButton";

import { sudokuUi } from "./ui";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * 24 px digits (30 px from `sm`), but never wider than a key: a key is about a ninth of the game's column (a size
 * container, so `cqw`), so a digit sized under a twelfth of the column fits inside one, border and gaps included, even
 * with a larger default font on a narrow phone.
 */
const DIGIT_TEXT = "text-[length:min(1.5rem,calc(100cqw/12))] sm:text-[length:min(1.875rem,calc(100cqw/12))]";

/** The digits 1–9 for the selected cell, then the notes toggle, Clear and Undo. */
export function NumberPad({
  notesMode,
  canUndo,
  disabled,
  onDigit,
  onToggleNotes,
  onClear,
  onUndo,
}: {
  notesMode: boolean;
  canUndo: boolean;
  disabled?: boolean;
  onDigit: (digit: number) => void;
  onToggleNotes: () => void;
  onClear: () => void;
  onUndo: () => void;
}) {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-3">
      <fieldset aria-label={notesMode ? "Note a digit" : "Place a digit"} className="grid w-full grid-cols-9 gap-1">
        {DIGITS.map((digit) => (
          <GameButton
            key={digit}
            disabled={disabled}
            onClick={() => onDigit(digit)}
            className={`h-12 rounded-md border-2 font-bold tabular-nums sm:h-14 ${DIGIT_TEXT} disabled:opacity-60 ${
              notesMode ? "border-sky-300 bg-sky-50 text-sky-800" : "border-stone-300 bg-white text-stone-900"
            }`}
          >
            {digit}
          </GameButton>
        ))}
      </fieldset>
      <div className="flex flex-wrap justify-center gap-2">
        <ControlButton theme={sudokuUi.theme} onClick={onToggleNotes} disabled={disabled} pressed={notesMode}>
          Notes
        </ControlButton>
        <ControlButton theme={sudokuUi.theme} onClick={onClear} disabled={disabled}>
          Clear
        </ControlButton>
        <ControlButton theme={sudokuUi.theme} onClick={onUndo} disabled={disabled || !canUndo}>
          Undo
        </ControlButton>
      </div>
    </div>
  );
}
