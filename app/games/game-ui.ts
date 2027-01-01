import type { ComponentType } from "react";

import type { GameSlug } from "../../games/catalog";
import type { ProgressRules } from "../../games/game-rules";
import type { OutcomeOf, ProgressOf, PublicPuzzleOf } from "../../games/rules";
import type { FriendsOutcomeOf } from "../../games/summaries";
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
 * Lightweight UI chrome shared by Home, Archive, Stats, and game headers: only colours and the inline SVG icon, so
 * shared pages never pull in any game's rules, board, or stats components.
 */
export interface GameUi {
  theme: GameTheme;
  /** The game's icon: shapes for a 24×24 SVG that `GameIcon` draws in the text colour (stroked by default). */
  Icon: ComponentType;
}

/**
 * How everyone did on one puzzle, shown on the game page once the player's own play counts. `yourOutcome` is the
 * player's outcome as counted in `stats`, to pick out; null while their play isn't counted.
 */
export type PuzzleStatsDetail<G extends GameSlug> = ComponentType<{
  stats: PuzzleStatsOf<G>;
  yourOutcome: OutcomeOf<G> | null;
}>;

/** The game's own stats for a player who has played it, shown on `/stats` below the streaks every game has. */
export type PlayerStatsDetail<G extends GameSlug> = ComponentType<{ stats: PlayerGameStatsOf<G> }>;

/**
 * Everything a game's daily puzzle page needs, bundled into that game's own lazy chunk so Home, Archive, Stats, and
 * other games' pages never load it.
 */
export interface GameBundle<G extends GameSlug> {
  Game: ComponentType<GameProps<G>>;
  rules: ProgressRules<PublicPuzzleOf<G>, ProgressOf<G>, OutcomeOf<G>>;
  /** How to play the game, shown in the game's help panel. */
  Rules: ComponentType;
  PuzzleStatsDetail: PuzzleStatsDetail<G>;
  /**
   * A finished play as friends see it ("Solved in 4", "Done · Wordy · 23 words"): the game's `summarizeOutcome` from
   * `games/<game>/summary.ts`, so the Friends panel never branches on the game. It reads only what friends get of a
   * play (the game's `outcomeForFriends`), which the server sends only once the play is finished (`rules.isFinished`,
   * as `status: "finished"`); the panel says "Playing" otherwise.
   */
  summarizeOutcome: (outcome: FriendsOutcomeOf<G>) => string;
  /**
   * True for a game whose finish ends with an animation (Guesswork's last row flipping): the panels a finish brings up
   * fade in after it (`animate-results-in`). Absent for games without one.
   */
  resultsWaitForTheFinish?: true;
}
