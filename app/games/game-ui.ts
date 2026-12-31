import type { ComponentType } from "react";

import type { GameSlug } from "../../games/catalog";
import type { OutcomeOf, ProgressOf, PublicPuzzleOf } from "../../games/rules";
import type { PlayerGameStatsOf, PuzzleStatsOf } from "../../server/stats/stats";

/** What a game's component gets on its daily puzzle page. */
export interface GameProps<G extends GameSlug> {
  puzzle: PublicPuzzleOf<G>;
  /** Shown in the share text, e.g. "Guesswork #12". */
  puzzleNumber: number;
  /** The puzzle's permalink, shared with the result. */
  puzzleUrl: string;
  /** The player's progress, owned by the page (which saves it). */
  progress: ProgressOf<G>;
  /** Called with the new progress after every move. */
  onProgress: (progress: ProgressOf<G>) => void;
}

/** What a game's state hook needs: the puzzle and the player's progress. */
export type GamePlayProps<G extends GameSlug> = Pick<GameProps<G>, "puzzle" | "progress" | "onProgress">;

/** A game's colours, as Tailwind classes. */
export interface GameTheme {
  /** Text in the game's colour. */
  text: string;
  /** A filled badge in the game's colour. */
  fill: string;
  /** A pale badge in the game's colour. */
  soft: string;
}

/**
 * What pages need from each game's UI outside the game itself (the game is in `game-components.ts`), so they never
 * branch on which game it is.
 */
export interface GameUi<G extends GameSlug> {
  theme: GameTheme;
  /** The game's icon: shapes for a 24×24 SVG that `GameIcon` draws in the text colour (stroked by default). */
  Icon: ComponentType;
  /** How to play the game, shown in the game's help panel. */
  Rules: ComponentType;
  /**
   * How everyone did on one puzzle, shown on the game page once the player's own play counts. `yourOutcome` is the
   * player's outcome as counted in `stats`, to pick out; null while their play isn't counted.
   */
  PuzzleStatsDetail: ComponentType<{ stats: PuzzleStatsOf<G>; yourOutcome: OutcomeOf<G> | null }>;
  /** The game's own stats for a player who has played it, below the streaks every game has. */
  PlayerStatsDetail: ComponentType<{ stats: PlayerGameStatsOf<G> }>;
}
