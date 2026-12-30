export { percentage } from "../shared/percentage";

/** The mean to one decimal place, or 0 for no values. */
export function average(values: readonly number[]): number {
  return meanOf(sum(values), values.length);
}

/** `total` shared over `count`, to one decimal place, or 0 when `count` is 0. */
export function meanOf(total: number, count: number): number {
  return count === 0 ? 0 : Math.round((total / count) * 10) / 10;
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
