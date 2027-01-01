import { ControlButton } from "~/components/ControlButton";
import { GameButton } from "~/components/GameButton";

import { sudokuUi } from "./ui";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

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
            className={`h-12 rounded-md border-2 text-2xl font-bold tabular-nums sm:h-14 sm:text-3xl disabled:opacity-60 ${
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
