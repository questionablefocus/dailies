import { describe, expect, it } from "vitest";

import { createMoveLog, type BoardMoves } from "./move-log";

interface CounterPuzzle {
  target: number;
}

type CounterMove = { action: "add"; delta: number };

interface CounterBoard {
  readonly total: number;
}

interface CounterBoardInPlay {
  total: number;
}

type CounterRefusal = "solved" | "overshoot";

const counterMoves: BoardMoves<CounterPuzzle, CounterMove, CounterBoard, CounterBoardInPlay, "added", CounterRefusal> =
  {
    startBoard: () => ({ total: 0 }),
    copyToPlay: (board) => ({ total: board.total }),
    playMove: (puzzle, board, move) => {
      if (board.total === puzzle.target) return { accepted: false, reason: "solved" };
      if (board.total + move.delta > puzzle.target) return { accepted: false, reason: "overshoot" };
      board.total += move.delta;
      return { accepted: true, effect: "added" };
    },
    parseMove: (value) => {
      if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
      const { action, delta } = value as Record<string, unknown>;
      if (action !== "add" || typeof delta !== "number" || !Number.isInteger(delta) || delta <= 0) return undefined;
      return { action: "add", delta };
    },
    sameMove: (first, second) => first.action === second.action && first.delta === second.delta,
  };

describe("createMoveLog", () => {
  const log = createMoveLog({ name: "Counter", maxMoves: 3, ...counterMoves });
  const puzzle: CounterPuzzle = { target: 3 };

  it("throws when boardOf is called with corrupt progress", () => {
    expect(() => log.boardOf(puzzle, { moves: [{ action: "add", delta: 99 }] })).toThrow(
      "Recorded Counter progress breaks the rules (overshoot)",
    );
  });

  it("throws a TypeError when submitMove receives a malformed move", () => {
    const badMove = { action: "add", delta: -1 } as unknown as CounterMove;
    expect(() => log.submitMove(puzzle, log.startProgress(), badMove)).toThrow(TypeError);
  });

  it("branches two moves from the same progress without corrupting the cached board", () => {
    const first = log.submitMove(puzzle, log.startProgress(), { action: "add", delta: 1 });
    expect(first.accepted).toBe(true);
    if (!first.accepted) return;

    const branchA = log.submitMove(puzzle, first.progress, { action: "add", delta: 1 });
    const branchB = log.submitMove(puzzle, first.progress, { action: "add", delta: 2 });

    expect(branchA).toMatchObject({ accepted: true, board: { total: 2 } });
    expect(branchB).toMatchObject({ accepted: true, board: { total: 3 } });
    expect(log.boardOf(puzzle, first.progress)).toEqual({ total: 1 });
  });

  it("reports solved rather than too_many_moves when a puzzle was solved on the final allowed move", () => {
    let progress = log.startProgress();
    for (let step = 0; step < 3; step++) {
      const next = log.submitMove(puzzle, progress, { action: "add", delta: 1 });
      if (!next.accepted) throw new Error(`unexpected refusal: ${next.reason}`);
      progress = next.progress;
    }

    expect(log.isFull(progress)).toBe(true);
    expect(log.submitMove(puzzle, progress, { action: "add", delta: 1 })).toEqual({
      accepted: false,
      reason: "solved",
    });
  });

  it("rejects array snapshots as malformed", () => {
    expect(log.replayProgress(puzzle, [])).toEqual({ valid: false, reason: "malformed" });
  });
});
