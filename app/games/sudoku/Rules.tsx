/** Sudoku's rules in brief: filling the grid, notes, and the difficulty by weekday. */
export function SudokuRules() {
  return (
    <>
      <p>
        Fill every empty cell with a digit from 1 to 9 so each row, each column and each 3×3 box holds every digit once.
        There is exactly one way to do it, and you never need to guess.
      </p>
      <h3 className="mt-4 font-semibold">Filling in</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Tap a cell, then a digit to place it. Clear empties the cell, and Undo takes back your last move.</li>
        <li>Turn on Notes to pencil in the digits a cell could hold; tap a noted digit again to rub it out.</li>
        <li>A digit that's already in its row, column or box shows in red. There's no other checking, and no lives.</li>
      </ul>
      <h3 className="mt-4 font-semibold">On a keyboard</h3>
      <p className="mt-1">
        Arrow keys move between cells, 1 to 9 fill one in, Backspace or Delete clears it, and N turns Notes on and off.
      </p>
      <h3 className="mt-4 font-semibold">Difficulty</h3>
      <p className="mt-1">
        Puzzles are medium on Monday and Tuesday, hard from Wednesday to Friday, and expert at the weekend.
      </p>
      <p className="mt-4">There's a new puzzle every day.</p>
    </>
  );
}
