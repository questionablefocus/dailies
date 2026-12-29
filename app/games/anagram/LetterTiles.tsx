interface LetterTilesProps {
  letters: readonly string[];
  onLetter: (letter: string) => void;
}

/** The seven letters as two staggered rows of tiles: four on top, three below. */
export function LetterTiles({ letters, onLetter }: LetterTilesProps) {
  const topRow = letters.slice(0, 4);
  const bottomRow = letters.slice(4);

  return (
    <fieldset aria-label="Letters" className="flex flex-col items-center gap-2">
      <TileRow letters={topRow} onLetter={onLetter} />
      <TileRow letters={bottomRow} onLetter={onLetter} />
    </fieldset>
  );
}

function TileRow({ letters, onLetter }: LetterTilesProps) {
  return (
    <div className="flex gap-2">
      {letters.map((letter) => (
        <button
          key={letter}
          type="button"
          // Keep focus off the tiles so a physical Enter submits the word instead of pressing the last tile tapped.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onLetter(letter)}
          className="size-16 rounded-2xl border-2 border-teal-700 bg-teal-50 text-3xl font-bold text-teal-900 uppercase shadow-sm select-none active:translate-y-0.5 active:bg-teal-200 sm:size-18"
        >
          {letter}
        </button>
      ))}
    </div>
  );
}
