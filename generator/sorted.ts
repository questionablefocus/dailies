/** True when every value comes after the one before it: sorted, with no duplicates. */
export function isSortedAndUnique(values: readonly string[]): boolean {
  return values.every((value, index) => index === 0 || (values[index - 1] as string) < value);
}

/** Index of `target` in an ascending sorted list of strings, or -1 if absent. */
export function binarySearch(sorted: readonly string[], target: string): number {
  let low = 0;
  let high = sorted.length - 1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const value = sorted[middle]!;
    if (value === target) return middle;
    if (value < target) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}
