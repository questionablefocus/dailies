import type { GameSlug } from "../../games/catalog";

/** Where this browser remembers that the player has been shown how to play a game. */
export function seenHowToPlayKey(game: GameSlug): string {
  return `dailies:seen-how-to-play:${game}`;
}

/** True once the player has been shown how to play the game in this browser (or when storage can't tell). */
export function hasSeenHowToPlay(game: GameSlug): boolean {
  try {
    return window.localStorage.getItem(seenHowToPlayKey(game)) !== null;
  } catch {
    // Without storage we can't remember, so don't open it on every visit.
    return true;
  }
}

export function rememberSeenHowToPlay(game: GameSlug): void {
  try {
    window.localStorage.setItem(seenHowToPlayKey(game), "1");
  } catch {
    // Nothing to remember it in.
  }
}
