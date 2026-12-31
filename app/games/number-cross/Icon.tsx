/** The game's icon: five squares in a cross, the middle one a plus and the right one an equals sign. */
export function NumberCrossIcon() {
  return (
    <>
      <rect x={1.5} y={9} width={6} height={6} rx={1} />
      <rect x={9} y={9} width={6} height={6} rx={1} />
      <rect x={16.5} y={9} width={6} height={6} rx={1} />
      <rect x={9} y={1.5} width={6} height={6} rx={1} />
      <rect x={9} y={16.5} width={6} height={6} rx={1} />
      <path d="M12 10.5v3M10.5 12h3M18 11h3M18 13h3" />
    </>
  );
}
