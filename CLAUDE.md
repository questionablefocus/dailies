# Project instructions

- `README.md` is the app's summary. Update it whenever a feature is added, changed or removed: move items from planned to built, and keep the architecture and domain sections accurate.
- `PLAN.md` holds the roadmap, domain model, open questions and the decisions log. Tick off tasks as they're completed and record answered questions in the decisions log.
- Keep PRs small: one roadmap item per PR, ideally well under 500 lines of hand-written code (word lists and lockfiles don't count).
- Before pushing, run `pnpm lint`, `pnpm format`, `pnpm typecheck` and `pnpm test`.

## Domain rules

- Bounded contexts live in `server/<context>/` and own their tables. No foreign keys or joins across contexts; refer to other contexts' entities by ID and go through their application services.
- Game rules live in `games/<game>/` and stay pure (no IO, no Worker APIs, no React). The UI, server and generator all use them.
- Every game implements one contract, `GameRules<Puzzle, Progress, Outcome, MoveDeps, PublicPuzzle>` in `games/game-rules.ts`: parsing puzzles, progress and outcomes (new and stored), the repeat key, what players get of a puzzle (`publicDefinition`, an identity for games whose offline play needs the whole puzzle), progress moving forward, the outcome, finished and the streak. Puzzle Catalog (publishing), `server/game-adapters.ts` (checking saved plays), Plays (reading outcomes), Stats (completions) and the browser's daily puzzle kit use a game only through it. The game's own UI, stats module and generator call its `games/<game>/` functions directly.
- A new game is a new `games/<game>/` folder whose `index.ts` exports its rules, registered in `games/rules.ts`; an entry in `games/catalog.ts` (name, tagline, first puzzle date); a `moveDeps` entry in `server/game-adapters.ts` (`undefined` if checking moves needs nothing from outside the rules); a maker (generator + validator) in `generator/<game>/maker.ts` reading its data files from `data/` through `DataFiles` (its `data/<game>/` folder named in the Worker's bundle in `server/word-lists.ts`) (one line in `generator/puzzles.ts`); its stats in `server/stats/<game>-stats.ts` (registered in `server/stats/game-stats.ts`); and a UI in `app/games/<game>/`: a lightweight `ui.tsx` (only `theme` and `Icon` — an original drawing in `Icon.tsx`: shapes for the 24×24, `currentColor` SVG that `GameIcon` in `app/games/icons.tsx` wraps — registered in `app/games/index.ts`), a `PlayerStats.tsx` panel (registered in `app/games/stats-ui.ts` for `/stats` only), and a lazy bundle in `<Game>Game.tsx` (registered in `app/games/game-components.ts`) exporting `Game`, `rules`, `Rules` (How to play), `PuzzleStatsDetail` (How everyone did) and `summarizeOutcome` (a finished play as friends see it, such as "Solved in 4": pure, in `games/<game>/summary.ts` with `outcomeForFriends`, the part of a finished outcome it reads and all the server sends friends of it, registered in `games/summaries.ts`; `games/summaries.test.ts` needs at least one case per game or it doesn't type-check); `/<game>` and `/<game>/:date` come from the catalog through one route, `app/routes/game.tsx`, so a game adds no route files.

## UI

- Games use `usePhysicalKeyboard` from `app/components/physical-keyboard.ts` for a physical keyboard and `GameButton` for every button pressed mid-game.
- Red-family colours (red, rose, orange, pink) only signal errors, such as Sudoku's clashing digits; game themes, lives and calm feedback use other hues.

## Code style

- Prefer clear, descriptive names over comments.
- Extract large standalone blocks into well-named functions.
- Prefer outside-in tests that describe behaviour (Worker tests through HTTP, Playwright for UI flows) over tests of internals. Pure game rules get direct tests because they *are* the behaviour.
