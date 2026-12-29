/** True when every value comes after the one before it: sorted, with no duplicates. */
export function isSortedAndUnique(values: readonly string[]): boolean {
  return values.every((value, index) => index === 0 || (values[index - 1] as string) < value);
}
