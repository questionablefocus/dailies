/** A whole-number percentage, or 0 when there is nothing to divide by. Shared by stats and the pages that show them. */
export function percentage(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}
