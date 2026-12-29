# Strikeout puzzle pool

`pool.txt` holds every Strikeout puzzle the game can publish, built by `pnpm puzzles:build-sum-strike-pool`
(`generator/sum-strike/build-pool.ts`) from a fixed seed. Don't edit it by hand: a test rebuilds it and re-solves
every puzzle.

One puzzle per line, written as its repeat key, which holds the whole puzzle: the grid's 49 digits row by row, a
space, then the solution as 49 characters, `1` for a kept cell and `0` for a struck one. Row and column targets are
worked out from the two.

Each puzzle is a grid of random digits 1–9 with a random keep/strike pattern of 15–21 struck cells, in which every row
and column strikes at least one cell and keeps at least one, kept only when the solver proves that pattern is the only
one meeting its targets and it can be found line by line, without guessing. The build prints the pool's size and how many cells its puzzles strike.
