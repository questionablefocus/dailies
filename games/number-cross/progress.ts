import { createLives, type LivesPhase } from "../lives";
import { createMoveLog, type MoveLogProgress, type SubmitMoveRefusal as MoveLogRefusal } from "../move-log";
import { isSolved, type Move, type MoveRefusal, numberCrossMoves } from "./board";
import { GAME_NAME } from "./puzzle";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * the board can be restarted: the board is replayed from the moves after the last restart.
 */
export type NumberCrossProgress = MoveLogProgress<Move>;

/**
 * A log longer than this is refused, and the browser refuses moves past it. An attempt takes at most 12 places and 3
 * mistakes, so it allows about 30 restarts.
 */
export const MAX_MOVES = 500;

export type SubmitMoveRefusal = MoveLogRefusal<MoveRefusal>;

const moveLog = createMoveLog({ name: GAME_NAME, maxMoves: MAX_MOVES, ...numberCrossMoves });

export const { startProgress, hasStarted, boardOf, submitMove, replayProgress, extendsProgress } = moveLog;

/**
 * Where a play stands: still playing, locked until a restart, out of moves for good (even when out of lives too, since
 * a restart is a move), or solved.
 */
export type NumberCrossPhase = LivesPhase;

/** Where a play stands, and its solve, mistakes and restarts (the outcome without the size). */
export const { phaseOf, outcomeOf: livesOutcomeOf } = createLives({ boardOf, isFull: moveLog.isFull, isSolved });
