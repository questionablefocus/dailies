/**
 * Progress as an append-only log of moves, for games whose state is a board the moves are replayed on (Sum Strike and
 * Sudoku). A game supplies how its moves play out on its board (`BoardMoves`), its name and its move cap; the log
 * owns replaying and re-checking progress, making a move, the cap, telling whether progress only adds moves, and
 * remembering the board each log leads to.
 */

/** A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. */
export interface MoveLogProgress<Move> {
  moves: Move[];
}

/** What a move did to a board in play, or why the rules refuse it (leaving the board as it was). */
export type MovePlayed<Effect extends string, Refusal extends string> =
  | { accepted: true; effect: Effect }
  | { accepted: false; reason: Refusal };

/**
 * How a game's moves play out on its board, as the move log needs it. `BoardInPlay` is the board a replay changes as
 * it plays moves; it is handed out as a `Board`, which is never changed again. Each game's `board.ts` exports one.
 */
export interface BoardMoves<
  Puzzle,
  Move,
  Board,
  BoardInPlay extends Board,
  Effect extends string,
  Refusal extends string,
> {
  startBoard(puzzle: Puzzle): BoardInPlay;
  copyToPlay(board: Board): BoardInPlay;
  /** Plays one move on the board in play itself, or says why it isn't allowed (leaving the board as it was). */
  playMove(puzzle: Puzzle, board: BoardInPlay, move: Move): MovePlayed<Effect, Refusal>;
  /** The move, with only its own fields so nothing else a client sent is kept, or undefined if it isn't one. */
  parseMove(value: unknown): Move | undefined;
  sameMove(first: Move, second: Move): boolean;
}

/** One game's move log: how its moves play out, its name (for the error a corrupt log raises) and its move cap. */
export interface MoveLogGame<
  Puzzle,
  Move,
  Board,
  BoardInPlay extends Board,
  Effect extends string,
  Refusal extends string,
> extends BoardMoves<Puzzle, Move, Board, BoardInPlay, Effect, Refusal> {
  name: string;
  /** A log longer than this is refused, and no move is added past it. */
  maxMoves: number;
}

/** Why a move wasn't added to the log: the rules refuse it, or the log is at its cap. */
export type SubmitMoveRefusal<Refusal extends string> = Refusal | "too_many_moves";

export type SubmitMoveResult<Move, Board, Effect extends string, Refusal extends string> =
  | { accepted: true; progress: MoveLogProgress<Move>; board: Board; effect: Effect }
  | { accepted: false; reason: SubmitMoveRefusal<Refusal> };

export type ProgressReplay<Move, Board, Refusal extends string> =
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

export function createMoveLog<
  Puzzle extends object,
  Move,
  Board,
  BoardInPlay extends Board,
  Effect extends string,
  Refusal extends string,
>(game: MoveLogGame<Puzzle, Move, Board, BoardInPlay, Effect, Refusal>) {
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
    if (!replay.valid) throw new Error(`Recorded ${game.name} progress breaks the rules (${replay.reason})`);
    rememberBoard(puzzle, progress, replay.board);
    return replay.board;
  }

  /** Makes a move on the board the progress leads to, adding it to the log if the rules allow it. */
  function submitMove(puzzle: Puzzle, progress: Progress, move: Move): SubmitMoveResult<Move, Board, Effect, Refusal> {
    if (isFull(progress)) return { accepted: false, reason: "too_many_moves" };
    const ownFields = game.parseMove(move);
    if (ownFields === undefined) throw new TypeError(`Not a ${game.name} move: ${JSON.stringify(move)}`);
    const board = game.copyToPlay(boardOf(puzzle, progress));
    const played = game.playMove(puzzle, board, ownFields);
    if (!played.accepted) return played;
    const extended = { moves: [...progress.moves, ownFields] };
    rememberBoard(puzzle, extended, board);
    return { accepted: true, progress: extended, board, effect: played.effect };
  }

  /**
   * Re-checks a progress snapshot sent by a client (for example before saving it on the server) by replaying every
   * move through the rules, in one pass on one board, stopping at the first move the rules refuse. The board is
   * remembered with the progress it returns.
   */
  function replayProgress(puzzle: Puzzle, snapshot: unknown): ProgressReplay<Move, Board, Refusal> {
    const progress = parseProgress(snapshot);
    if (progress === undefined) return { valid: false, reason: "malformed" };
    const board = game.startBoard(puzzle);
    for (const [moveIndex, move] of progress.moves.entries()) {
      const played = game.playMove(puzzle, board, move);
      if (!played.accepted) return { valid: false, reason: played.reason, moveIndex };
    }
    rememberBoard(puzzle, progress, board);
    return { valid: true, progress, board };
  }

  /** The log's moves, each with only its own fields, if it has the shape of a log and isn't over the cap. */
  function parseProgress(snapshot: unknown): Progress | undefined {
    if (typeof snapshot !== "object" || snapshot === null) return undefined;
    const { moves } = snapshot as Record<string, unknown>;
    if (!Array.isArray(moves) || moves.length > game.maxMoves) return undefined;
    const parsed: Move[] = [];
    for (const value of moves) {
      const move = game.parseMove(value);
      if (move === undefined) return undefined;
      parsed.push(move);
    }
    return { moves: parsed };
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
