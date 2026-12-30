# Number Cross puzzle pool

`pool.txt` holds every Number Cross puzzle the game can publish, built by `pnpm puzzles:build-number-cross-pool`
(`generator/number-cross/build-pool.ts`) from a fixed seed. Don't edit it by hand: a test rebuilds it and re-checks
every puzzle.

One puzzle per line, written as its repeat key, which holds the whole puzzle: its size (`small`, `medium` or
`large`), then each row of the grid, separated by spaces, with `.` for an empty square, `+ - * /` for the operators,
`=`, numbers 1–99, and `?` before a blank's number, such as `small ?12*?2=24 ..+.* ..46.?3 ..=.= ..48.72`.

There are 626 small, 939 medium and 626 large puzzles, six years of the weekday rotation. Each comes from its own
random layout of equations on the lattice (reaching every edge) and its own random numbers, with no `× 1`, `÷ 1` or
`a ÷ a`, then random blanks, so every equation has at least one. It's kept only when the bank fits in exactly one way
(an exhaustive search) and the deduction in `generator/number-cross/solver.ts` places every number without guessing.
Small puzzles have 3–4 equations and 3–4 blanks, medium 5–6 and 5–7, large 8–10 and 9–12. The build prints, for each
size, how many equations and blanks its puzzles have and how often each operator is used.
