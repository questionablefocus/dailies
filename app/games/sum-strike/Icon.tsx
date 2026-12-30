/** The game's icon: two number tiles, a 1 and a 7, with the 7 struck out. */
export function SumStrikeIcon() {
  return (
    <>
      <rect x={1.5} y={7} width={9} height={9} rx={1.75} />
      <path d="M5 9.75l1.25-1v6" />
      <g strokeOpacity={0.45}>
        <rect x={13.5} y={7} width={9} height={9} rx={1.75} />
        <path d="M16.75 10.25h3l-2 5" />
      </g>
      <path d="M12.5 19l11-14" strokeWidth={2} />
    </>
  );
}
