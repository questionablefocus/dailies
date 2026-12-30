/** A game's share text with the shared puzzle's link on its last line, so whoever sees it can open that puzzle. */
export function withPuzzleLink(text: string, puzzleUrl: string): string {
  return `${text}\n${puzzleUrl}`;
}
