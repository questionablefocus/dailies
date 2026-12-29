import type { ComponentType } from "react";

import type { GameSlug } from "../../games/catalog";
import type { PlayerGameStatsOf } from "../../server/stats/stats";
import type { PlaySoFar } from "../../server/today/todays-games";
import type { PlayStatus } from "./play-status";

/** A game's colours, as Tailwind classes. */
export interface GameTheme {
  /** A strip of the game's colour along the top of a card. */
  accent: string;
  /** Text in the game's colour. */
  text: string;
  /** A filled badge in the game's colour. */
  fill: string;
  /** A pale badge in the game's colour. */
  soft: string;
}

/** What pages need from each game's UI, so they never branch on which game it is. */
export interface GameUi<G extends GameSlug> {
  theme: GameTheme;
  describePlay(play: PlaySoFar<G> | null): PlayStatus;
  /** How to play the game, shown in the game's help panel. */
  HowToPlay: ComponentType;
  /** The game's own stats for a player who has played it, below the streaks every game has. */
  PlayerStatsDetail: ComponentType<{ stats: PlayerGameStatsOf<G> }>;
}
