import { GameButton } from "~/components/GameButton";

interface LetterTilesProps {
  letters: readonly string[];
  onLetter: (letter: string) => void;
  disabled?: boolean;
}

/** The seven letters as two staggered rows of tiles: four on top, three below. */
export function LetterTiles({ letters, onLetter, disabled }: LetterTilesProps) {
  const topRow = letters.slice(0, 4);
  const bottomRow = letters.slice(4);

  return (
    <fieldset aria-label="Letters" className="flex flex-col items-center gap-2">
      <TileRow letters={topRow} onLetter={onLetter} disabled={disabled} />
      <TileRow letters={bottomRow} onLetter={onLetter} disabled={disabled} />
    </fieldset>
  );
}

function TileRow({ letters, onLetter, disabled }: LetterTilesProps) {
  return (
    <div className="flex gap-2">
      {letters.map((letter) => (
        <GameButton
          key={letter}
          disabled={disabled}
          onClick={() => onLetter(letter)}
          className="size-16 rounded-2xl border-2 border-teal-700 bg-teal-50 text-3xl font-bold text-teal-900 uppercase shadow-sm select-none active:translate-y-0.5 active:bg-teal-200 disabled:opacity-60 sm:size-18"
        >
          {letter}
        </GameButton>
      ))}
    </div>
  );
}
