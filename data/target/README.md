# Target puzzle pool

`pool.txt` holds every Target puzzle the game can publish, built ahead of time by `pnpm puzzles:build-target-pool`
(`generator/target/build-pool.ts`) because solving a deal takes too long for a 10 ms publishing run. Don't edit it by hand:
a test re-solves every puzzle and fails if a par isn't the fewest numbers. The build prints the pool's size, par mix
and deal variety.

One puzzle per line: the six numbers (largest first), the target, the par, then one par solution as steps
`<left><operator><right>`, where 0–5 are the starting numbers in line order and each step's result takes the next id.

```
100 8 7 5 3 2 803 3 0*1 6+4
```

is 100 × 8 = 800 (id 6), then 800 + 3 = 803, with 3 numbers. A line's first seven fields (`100 8 7 5 3 2 803`) are
the puzzle's repeat key, so the Worker reads the keys without parsing the lines.

The pool is built from a fixed seed: 0–4 large numbers (25, 50, 75, 100, each at most once), chosen evenly, small
numbers from two of each 1–10, and a target picked at random among those the deal makes with par 3–5. No two puzzles
share their sorted numbers and target, and no deal of six numbers appears more than 3 times.
