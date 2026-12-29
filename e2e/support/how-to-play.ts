import { seenHowToPlayKey } from "../../app/play/seen-how-to-play";
import { games } from "../../games/catalog";

/**
 * Browser storage for a player who has already seen every game's How to play, so it doesn't open over the page.
 * Every test starts like this (see playwright.config.ts) except the ones about How to play itself.
 */
export function howToPlaySeen(baseURL: string) {
  return {
    cookies: [],
    origins: [
      {
        origin: new URL(baseURL).origin,
        localStorage: games.map((game) => ({ name: seenHowToPlayKey(game.slug), value: "1" })),
      },
    ],
  };
}
