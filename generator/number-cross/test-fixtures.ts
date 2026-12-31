import { puzzleFromRepeatKey } from "../../games/number-cross/puzzle";

/** A small puzzle whose bank's 3 and 11 go either way round in `? × ? = 33`. Found by adding a blank to a pool puzzle. */
export const TWO_SOLUTIONS = puzzleFromRepeatKey("small 5*13=?65 ....- ....32 ....= ?11*?3=?33");

/**
 * A small puzzle whose bank (1, 1, 2, 4) repeats a number and still fits two different ways: `3 − ? = ?` takes 1 then
 * 2, or 2 then 1. Found by adding a blank to a pool puzzle.
 */
export const REPEATED_NUMBERS_TWO_SOLUTIONS = puzzleFromRepeatKey("small ?4/2=2 -.... 3-?1=?2 =.... ?1....");

/**
 * A medium puzzle with one solution that the deduction can't reach: no blank has a single possible number and no
 * number fits only as many blanks as it has copies, so a player would have to guess. Found by adding a blank to a pool
 * puzzle.
 */
export const NEEDS_A_GUESS = puzzleFromRepeatKey(
  "medium ?42*?2=?84.. *...... ?2.?77-?48=29 =.-.-.. 84-?48=36.. ..=.=.. ..29.12..",
);
