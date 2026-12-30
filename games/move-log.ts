/**
 * Progress as an append-only log of moves, for games whose state is a board the moves are replayed on (Strikeout and
 * Sudoku). A game supplies its board functions and its move cap; the log owns replaying and re-checking progress,
 * making a move, the cap, telling whether progress only adds moves, and remembering the board each log leads to.
 */

/** A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. */
export interface MoveLogProgress<Move> {
  moves: Move[];
}

/** What a move did to a board in play, or why the rules refuse it (leaving the board as it was). */
export type MovePlayed<Effect, Refusal> = { accepted: true; effect: Effect } | { accepted: false; reason: Refusal };

/**
 * One game's board, as the move log needs it. `BoardInPlay` is the board a replay changes as it plays moves; it is
 * handed out as a `Board`, which is never changed again.
 */
export interface MoveLogBoard<Puzzle, Move, Board, BoardInPlay extends Board, Effect, Refusal> {
  /** The game's name, for the error a corrupt log raises. */
  name: string;
  /** A log longer than this is refused, and no move is added past it. */
  maxMoves: number;
  startBoard(puzzle: Puzzle): BoardInPlay;
  copyToPlay(board: Board): BoardInPlay;
  /** Plays one move on the board in play itself, or says why it isn't allowed (leaving the board as it was). */
  playMove(puzzle: Puzzle, board: BoardInPlay, move: Move): MovePlayed<Effect, Refusal>;
  isMoveShaped(value: unknown): value is Move;
  /** Only the move's own fields, so nothing else a client sent is kept. */
  normaliseMove(move: Move): Move;
  sameMove(first: Move, second: Move): boolean;
}

export type SubmitMoveResult<Move, Board, Effect, Refusal> =
  | { accepted: true; progress: MoveLogProgress<Move>; board: Board; effect: Effect }
  | { accepted: false; reason: Refusal | "too_many_moves" };

export type ProgressReplay<Move, Board, Refusal> =
  | { valid: true; progress: MoveLogProgress<Move>; board: Board }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: Refusal; moveIndex: number };

function startProgress<Move>(): MoveLogProgress<Move> {
  return { moves: [] };
}

/** A play has started once a move is made; until then there is nothing to save. */
function hasStarted<Move>(progress: MoveLogProgress<Move>): boolean {
  return progress.moves.length > 0;
}

export function createMoveLog<Puzzle extends object, Move, Board, BoardInPlay extends Board, Effect, Refusal>(
  game: MoveLogBoard<Puzzle, Move, Board, BoardInPlay, Effect, Refusal>,
) {
  type Progress = MoveLogProgress<Move>;

  /**
   * The board each replayed or extended progress leads to on a puzzle, remembered with that puzzle and progress, so a
   * request or a page that replays a log once can then work out the outcome and draw the board without replaying it
   * again. Puzzles, progress and boards are never changed once made, so a remembered board stays right.
   */
  const boardsByPuzzle = new WeakMap<Puzzle, WeakMap<Progress, Board>>();

  function rememberBoard(puzzle: Puzzle, progress: Progress, board: Board) {
    const boards = boardsByPuzzle.get(puzzle) ?? new WeakMap<Progress, Board>();
    boardsByPuzzle.set(puzzle, boards);
    boards.set(progress, board);
  }

  /**
   * The board after every move: the one remembered for this puzzle and progress if they were replayed or extended
   * here, otherwise replayed now. Progress must follow the rules (see `replayProgress`).
   */
  function boardOf(puzzle: Puzzle, progress: Progress): Board {
    const remembered = boardsByPuzzle.get(puzzle)?.get(progress);
    if (remembered) return remembered;
    const replay = replayProgress(puzzle, progress);
    if (!replay.valid) throw new Error(`Recorded ${game.name} progress breaks the rules (${String(replay.reason)})`);
    rememberBoard(puzzle, progress, replay.board);
    return replay.board;
  }

  /** Makes a move on the board the progress leads to, adding it to the log if the rules allow it. */
  function submitMove(puzzle: Puzzle, progress: Progress, move: Move): SubmitMoveResult<Move, Board, Effect, Refusal> {
    if (progress.moves.length >= game.maxMoves) return { accepted: false, reason: "too_many_moves" };
    const board = game.copyToPlay(boardOf(puzzle, progress));
    const played = game.playMove(puzzle, board, move);
    if (!played.accepted) return played;
    const extended = { moves: [...progress.moves, game.normaliseMove(move)] };
    rememberBoard(puzzle, extended, board);
    return { accepted: true, progress: extended, board, effect: played.effect };
  }

  /**
   * Re-checks a progress snapshot sent by a client (for example before saving it on the server) by replaying every
   * move through the rules, in one pass on one board, stopping at the first move the rules refuse. The board is
   * remembered with the progress it returns.
   */
  function replayProgress(puzzle: Puzzle, snapshot: unknown): ProgressReplay<Move, Board, Refusal> {
    if (!isProgressShaped(snapshot)) return { valid: false, reason: "malformed" };
    const board = game.startBoard(puzzle);
    for (const [moveIndex, move] of snapshot.moves.entries()) {
      const played = game.playMove(puzzle, board, move);
      if (!played.accepted) return { valid: false, reason: played.reason, moveIndex };
    }
    const progress = { moves: snapshot.moves.map(game.normaliseMove) };
    rememberBoard(puzzle, progress, board);
    return { valid: true, progress, board };
  }

  function isProgressShaped(snapshot: unknown): snapshot is Progress {
    if (typeof snapshot !== "object" || snapshot === null) return false;
    const { moves } = snapshot as Record<string, unknown>;
    return Array.isArray(moves) && moves.length <= game.maxMoves && moves.every(game.isMoveShaped);
  }

  /** True when `next` keeps every saved move, in order, and only adds moves after them. */
  function extendsProgress(saved: Progress, next: Progress): boolean {
    return saved.moves.every((move, index) => {
      const nextMove = next.moves[index];
      return nextMove !== undefined && game.sameMove(move, nextMove);
    });
  }

  /** True once the log holds as many moves as it can. */
  function isFull(progress: Progress): boolean {
    return progress.moves.length >= game.maxMoves;
  }

  return {
    startProgress: startProgress<Move>,
    hasStarted: hasStarted<Move>,
    boardOf,
    submitMove,
    replayProgress,
    extendsProgress,
    isFull,
  };
}
