import { ControlButton } from "~/components/ControlButton";
import { GameButton } from "~/components/GameButton";

import { sudokuUi } from "./ui";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The digits 1–9 for the selected cell, then the notes toggle, Clear and Undo. */
export function NumberPad({
  notesMode,
  canUndo,
  onDigit,
  onToggleNotes,
  onClear,
  onUndo,
}: {
  notesMode: boolean;
  canUndo: boolean;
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
            onClick={() => onDigit(digit)}
            className={`h-12 rounded-md border-2 text-xl font-semibold tabular-nums ${
              notesMode ? "border-sky-300 bg-sky-50 text-sky-800" : "border-stone-300 bg-white text-stone-900"
            }`}
          >
            {digit}
          </GameButton>
        ))}
      </fieldset>
      <div className="flex flex-wrap justify-center gap-2">
        <GameButton
          aria-pressed={notesMode}
          onClick={onToggleNotes}
          className={`rounded-full border-2 px-5 py-2 font-medium ${
            notesMode ? `border-transparent ${sudokuUi.theme.fill}` : "border-stone-300 bg-white text-stone-800"
          }`}
        >
          Notes
        </GameButton>
        <ControlButton theme={sudokuUi.theme} onClick={onClear}>
          Clear
        </ControlButton>
        <ControlButton theme={sudokuUi.theme} onClick={onUndo} disabled={!canUndo}>
          Undo
        </ControlButton>
      </div>
    </div>
  );
}
