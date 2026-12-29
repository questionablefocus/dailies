# Project instructions

- `README.md` is the app's summary. Update it whenever a feature is added, changed or removed: move items from planned to built, and keep the architecture and domain sections accurate.
- `PLAN.md` holds the roadmap, domain model, open questions and the decisions log. Tick off tasks as they're completed and record answered questions in the decisions log.
- Keep PRs small: one roadmap item per PR, ideally well under 500 lines of hand-written code (word lists and lockfiles don't count).
- Before pushing, run `pnpm lint`, `pnpm format`, `pnpm typecheck` and `pnpm test`.

## Domain rules

- Bounded contexts live in `server/<context>/` and own their tables. No foreign keys or joins across contexts; refer to other contexts' entities by ID and go through their application services.
- Game rules live in `games/<game>/` and stay pure (no IO, no Worker APIs, no React). The UI, server and generator all use them.
- Every game implements one contract, `GameRules<Puzzle, Progress, Outcome>` in `games/game-rules.ts` (parse puzzles and stored data, repeat key, progress, outcome, finished, streak, share text). The server, Plays, Stats and the browser's daily puzzle kit only use a game through it.
- A new game is a new `games/<game>/` folder whose `index.ts` exports its rules, an entry in `games/catalog.ts` (name, tagline, first puzzle date, rules), a generator + validator in `generator/<game>/`, its stats in `server/stats/<game>-stats.ts` (registered in `server/stats/game-stats.ts`), and a UI in `app/games/<game>/` (registered in `app/games/index.ts`).

## Code style

- Prefer clear, descriptive names over comments.
- Extract large standalone blocks into well-named functions.
- Prefer outside-in tests that describe behaviour (Worker tests through HTTP, Playwright for UI flows) over tests of internals. Pure game rules get direct tests because they *are* the behaviour.
