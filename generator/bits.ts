/** Number of set bits in a 32-bit integer (Brian Kernighan's algorithm). */
export function popcount(bits: number): number {
  let count = 0;
  for (let remaining = bits; remaining !== 0; remaining &= remaining - 1) count++;
  return count;
}
