import { gameBySlug } from "../catalog";
import { createLives } from "../lives";
import { createMoveLog, type MoveLogProgress, type SubmitMoveRefusal as MoveLogRefusal } from "../move-log";
import { isSolved, type Move, type MoveRefusal, numberCrossMoves } from "./board";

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

const moveLog = createMoveLog({ name: gameBySlug["number-cross"].name, maxMoves: MAX_MOVES, ...numberCrossMoves });

export const { startProgress, hasStarted, boardOf, submitMove, replayProgress, extendsProgress } = moveLog;

/** Where a play stands, and its solve, this attempt's mistakes and the restarts. */
export const { phaseOf, outcomeOf } = createLives({ boardOf, isFull: moveLog.isFull, isSolved });
