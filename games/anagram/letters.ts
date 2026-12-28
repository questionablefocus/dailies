/**
 * Returns the letters in a new random order (Fisher–Yates).
 * `random` returns a number in [0, 1), like `Math.random`.
 */
export function shuffleLetters(letters: readonly string[], random: () => number): string[] {
  const shuffled = [...letters];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}
