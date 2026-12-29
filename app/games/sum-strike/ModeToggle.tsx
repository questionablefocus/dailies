import { GameButton } from "~/components/GameButton";

import type { TapMode } from "./useSumStrikeGame";

const MODES: { mode: TapMode; label: string }[] = [
  { mode: "strike", label: "Strike out" },
  { mode: "circle", label: "Circle" },
];

/** Chooses what tapping a cell does. */
export function ModeToggle({ mode, onChange }: { mode: TapMode; onChange: (mode: TapMode) => void }) {
  return (
    <fieldset aria-label="Tap to" className="flex rounded-full border-2 border-stone-300 bg-white p-1">
      {MODES.map((option) => (
        <GameButton
          key={option.mode}
          aria-pressed={mode === option.mode}
          onClick={() => onChange(option.mode)}
          className={`min-h-11 rounded-full px-5 font-medium ${
            mode === option.mode ? "bg-rose-700 text-white" : "text-stone-700"
          }`}
        >
          {option.label}
        </GameButton>
      ))}
    </fieldset>
  );
}
