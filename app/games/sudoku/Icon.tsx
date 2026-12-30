/** Sudoku's icon: a frame split into 3×3 boxes by heavier lines, with a few digits given (dots). */
export function SudokuIcon() {
  return (
    <>
      <rect x={2.5} y={2.5} width={19} height={19} rx={2} strokeWidth={1.25} />
      <path d="M8.83 2.5v19M15.17 2.5v19M2.5 8.83h19M2.5 15.17h19" strokeWidth={2.25} strokeLinecap="butt" />
      <g fill="currentColor" stroke="none">
        <circle cx={5.67} cy={5.67} r={1.25} />
        <circle cx={18.33} cy={5.67} r={1.25} />
        <circle cx={12} cy={12} r={1.25} />
        <circle cx={5.67} cy={18.33} r={1.25} />
      </g>
    </>
  );
}
