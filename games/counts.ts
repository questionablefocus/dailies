const countFormat = new Intl.NumberFormat("en-GB");

/** A count with thousands separators, such as "1,204". */
export function formatCount(count: number): string {
  return countFormat.format(count);
}

/** A count with its noun, such as "1 word" or "23 words". */
export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}
