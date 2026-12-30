# Sum Strike puzzle pool

`pool.txt` holds every Sum Strike puzzle the game can publish, built by `pnpm puzzles:build-sum-strike-pool`
(`generator/sum-strike/build-pool.ts`) from a fixed seed. Don't edit it by hand: a test rebuilds it and re-solves
every puzzle.

One puzzle per line, written as its repeat key, which holds the whole puzzle: the grid's 49 digits row by row, a
space, then the solution as 49 characters, `1` for a kept cell and `0` for a struck one. Row and column targets are
worked out from the two.

Each puzzle is a grid of random digits 1–9 with a random keep/strike pattern of 20–26 struck cells, in which every row
and column strikes at least one cell and keeps at least one and no row or column target is over 28, kept only when it
can be found line by line, without guessing, in at most three sweeps, and the solver proves that pattern is the only one
meeting its targets. The build prints the pool's size, how many cells its puzzles strike, how large their targets are
and how many sweeps of deduction they need.
