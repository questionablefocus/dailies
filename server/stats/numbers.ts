export { percentage } from "../shared/percentage";

/** The mean to one decimal place, or 0 for no values. */
export function average(values: readonly number[]): number {
  return values.length === 0 ? 0 : Math.round((sum(values) / values.length) * 10) / 10;
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
