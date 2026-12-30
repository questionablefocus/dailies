import { gameBySlug } from "../catalog";
import { createLives, type LivesPhase } from "../lives";
import { createMoveLog, type MoveLogProgress, type SubmitMoveRefusal as MoveLogRefusal } from "../move-log";
import { isSolved, type Move, type MoveRefusal, sumStrikeMoves } from "./board";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * circles can be removed and the board restarted: the board is replayed from the moves after the last restart.
 */
export type SumStrikeProgress = MoveLogProgress<Move>;

/** A log longer than this is refused, and the browser refuses moves past it. */
export const MAX_MOVES = 1000;

export type SubmitMoveRefusal = MoveLogRefusal<MoveRefusal>;

const moveLog = createMoveLog({ name: gameBySlug["sum-strike"].name, maxMoves: MAX_MOVES, ...sumStrikeMoves });

export const { startProgress, hasStarted, boardOf, submitMove, replayProgress, extendsProgress } = moveLog;

/** Where a play stands: still playing, locked until a restart, out of moves for good, or solved. */
export type SumStrikePhase = LivesPhase;

/** Where a play stands, and its solve, mistakes and restarts (Sum Strike's outcome). */
export const { phaseOf, outcomeOf: livesOutcomeOf } = createLives({ boardOf, isFull: moveLog.isFull, isSolved });
