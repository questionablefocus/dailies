# Dailies

A collection of free daily word and number puzzles at [dailies.questionablefocus.com](https://dailies.questionablefocus.com). A new puzzle for every game, every day. No ads.

## Games

| Game | Status | How it plays |
|---|---|---|
| **Guesswork** | Daily puzzle | Find the hidden five-letter word in six guesses. Each guess shows which letters are in the right place, in the word but elsewhere, or not in the word. |
| **Wordsmith** | Daily puzzle | Seven letters. Find the seven goal words to finish the day, then as many more words of four or more letters as you like. Letters can be reused. No time limit; milestones show how you're doing. |
| **Target** | Daily puzzle since 29 Dec 2026 | Six numbers. Combine them with + − × ÷ to make a target from 101 to 999, in as few numbers as you can (par). Undo and start again as often as you like until you make it. |
| **Sum Strike** | Daily puzzle since 29 Dec 2026 | A 7×7 grid of numbers from 1 to 9. Strike out numbers until every row and column adds up to its target. Three lives: striking a number that stays costs one. Exactly one solution, found without guessing. |
| **Sudoku** | Daily puzzle since 30 Dec 2026 | Classic 9×9 Sudoku: fill every row, column and 3×3 box with 1 to 9. Medium on Monday and Tuesday, hard from Wednesday to Friday, expert at the weekend. Exactly one solution, found by logic alone. Notes, undo and clash highlighting; no lives. |

## Features

Built:

- App shell on Cloudflare Workers: a header with the site name, a link to Stats and the account corner (below), and no footer
- Signing in with the Questionable Focus account (`auth.questionablefocus.com`), optional, through the shared auth client (set up in `app/auth/`): the header has a small "Sign in" link that comes back to the page it was on, and once signed in the account's picture (or name) opens a menu with "Sign out" (Dailies only) and "Sign out of all apps". Signing in doesn't change whose progress you see yet. It's off in production until it goes live: without `AUTH_ISSUER` and `DAILIES_CLIENT_SECRET` the header shows nothing about it and `/auth/*` answers 503. PLAN.md §1.7 has how it works and the go-live steps
- Home page: today's date once at the top ("Wednesday 30 December"), then a card per game with its icon (an original inline SVG, each game UI's `Icon` in `app/games/<game>/Icon.tsx`, drawn in the text colour) and how far you've got with today's puzzle as a badge ("Play", "In progress" or "Done", read from the game's rules), plus your current streak. Cards still open the game when today's puzzle hasn't been published. On a first visit the page switches to the player's own date once the browser has told the server its time zone. Below them, "Recent puzzles" lists each game's puzzles from the last 7 days (newest first, labelled "Today", "Yesterday" or the weekday, with the full date for screen readers, linking to `/<game>/<date>`) with the same badge for each, and a teaser for the archive.
- `GET /api/health` reports `{ "status": "ok", "commit": "<sha>" }` plus the deployed Worker version
- Guesswork rules (`games/word-guess/`): guess feedback with the duplicate-letter rule, guess submission and rejection, win/loss and streak qualification, keyboard state, re-validation of saved progress, and share text.
- Guesswork UI (`app/games/word-guess/`): a mobile-first 6×5 board with a staggered tile reveal (off when the player prefers reduced motion), an on-screen keyboard coloured by what you've learned, physical keyboard support, rejection messages with a shake, and a result panel with a Share button (Web Share, or copy to the clipboard). Green = correct, yellow = present, slate grey = absent, and every tile and key also has a text label. `/word-guess` is today's puzzle in your time zone and `/word-guess/YYYY-MM-DD` the puzzle for a date, with your guesses saved; the valid-guess list (about 29 kB gzipped) loads as its own chunk after the page while the puzzle is unfinished, so the board is ready straight away and a guess made before it arrives is asked to wait. If two tabs guess differently, online or offline, the guesses made first win and the other tab shows them.
- Wordsmith rules (`games/anagram/`): word checks with clear rejection reasons, scoring with pangram bonus, milestones scaled to each puzzle's max score, seven goal words per puzzle, leaning towards short words (lengths 4, 4, 5, 5, 5, 6 and 7, no pangram unless nothing else is left, everyday-looking words first) and stored in the puzzle when it is published (puzzles published before then work theirs out by the first rule, from 4 letters up to the shortest pangram, frozen by a golden test), done once every goal word is found (which finishes the day and counts toward the streak, with play carrying on after), progress validation, letter shuffling and share text ("Wordsmith #12 ✅ 7/7 · Wordy · 23 words").
- Wordsmith game (`app/games/anagram/`, at `/anagram`): tap the seven letter tiles or type on a keyboard, Delete, Shuffle and Enter; feedback for every word (points, a "Pangram!" moment, or why it wasn't accepted, announced to screen readers); score, current milestone and a milestone track with the points to the next; the seven goal words as small empty letter boxes, shortest first, filled in as they're found ("Goal words: 3 of 7", with "Goal word! +5 · 3 of 7" announced), and a compact "Done!" result below the controls once they all are, with play carrying on; found words listed alphabetically; share your result (Web Share, or copy to the clipboard); an "Every word" celebration at 100%. `/anagram` is today's puzzle in your time zone and `/anagram/YYYY-MM-DD` the puzzle for a date, headed with the game and date ("Wordsmith · 30 Dec"); older puzzles say the archive is coming soon and future or unpublished ones say they aren't out yet.
- How everyone did: once your play counts (a finished Guesswork, a solved Target, Sum Strike or Sudoku, or a done Wordsmith), the game page shows everyone's stats for the puzzle with your own result picked out as the server counted it: Guesswork players, solve rate and guesses taken; Wordsmith players, the share done, average score and words, and the share reaching each milestone; Target players, solve % and the share on par; Sum Strike players, solve %, the share of solves with no mistake or restart, and average restarts; Sudoku players and solve %. It loads once the server has your play, which the stats always count, since a save updates its puzzle's stats as it saves the play; it asks again when the server says there have been too many asks, and says so if it can't load (with Try again). Each game's panel lives in its UI module (`gameUis[game].PuzzleStatsDetail`).
- Sharing: every share comes with a link to that day's puzzle (`https://dailies.questionablefocus.com/<game>/<date>`, built from the origin the page was asked for, so local and preview links point at themselves). The games' share text stays the result alone; the Share button (`app/components/ShareButton.tsx`) gives Web Share the result as its text and the link as its `url`, so the link appears once, or copies the result with the link on its last line. It sits centred under every game, with "Copied" shown beneath it. Someone opening the link lands on that puzzle and can play it while it's in the 7-day free window (on a first visit, before the browser has reported its time zone, the player's date comes from the zone Cloudflare places them in, so a link for their today opens even ahead of UTC); an older link shows the archive page with a "Play today's …" button. Game pages are titled and headed with the game and date ("Wordsmith · 30 Dec"), never the puzzle number, which only the share text keeps. Each game page has link preview tags (Open Graph and a Twitter summary card): a dated page is "Wordsmith · 30 Dec" with its link, today's page just "Wordsmith" with `/anagram`, plus the game's tagline, never the puzzle or anyone's progress (`app/play/daily-puzzle-meta.ts`).
- How to play: a "?" button in each game's header opens a dialog with the game's rules (Guesswork shows what each tile colour means with the board's own tiles; Wordsmith explains goal words, points and milestones). It opens by itself on a player's first visit to each game. The content lives in each game's UI module (`gameUis[game].Rules`).
- Daily puzzle pages (`app/play/`, shared by the games): one route for every game's pages (`app/routes/game.tsx`, `/:game/:date?`, with an unknown slug getting the site's 404), whose loader (`loadDailyPuzzle`) reads the puzzle with the game's rules and whose page (`DailyPuzzle`), headed with the game's icon, name and the puzzle's date, renders the game's component from `app/games/game-components.ts` (each game its own chunk, loaded alongside the page's data, so other pages don't carry every game's code), a friendly page for locked and not-yet-out puzzles (and a Try again page when offline), and saved progress. Progress the server hasn't confirmed is kept in the browser with the date it was made, so play survives reloads and works offline and still counts on the day; it is sent with the v1 API 5 seconds after the player's last move, so a run of quick moves is one save, and at least every 30 seconds while moves keep coming. It goes at once when the play starts counting toward the streak, when the player goes to another page of the site, and when the page is hidden or closed (a `keepalive` request, so it outlives the page; if a save is already on its way then, the newest progress follows once that one is back, if the page is still open (even on another page of the site), and otherwise stays in the browser for the next visit). It is retried with backoff, and sent the next time the game is opened (any day). Wordsmith words found in another tab or device are merged on the server (and in the browser between offline tabs); Guesswork keeps the saved guesses. Each game's progress rules, shared by the server and the browser, live in `games/<game>/progress-rules.ts`. On a first visit, today's page switches to the player's own date once the browser has told the server its time zone.
- Sum Strike rules (`games/sum-strike/`), the second number game: a 7×7 grid of digits with row and column targets derived from its one solution; strike, circle and uncircle moves with clear refusals; three lives, where a wrong strike isn't applied but leaves a fixed circle; restart once out of lives; an append-only move log of up to 1,000 moves, replayed to check saved progress; the outcome (solved, this attempt's mistakes, restarts) and share text.
- Sudoku rules (`games/sudoku/`), the third number game: puzzles with givens, a solution (never sent to the browser: the rules don't need it) and a difficulty (medium on Monday and Tuesday, hard Wednesday to Friday, expert at the weekend, from `difficultyOn(date)`); place, clear, pencil-mark notes and undo moves with clear refusals (givens never change); clashes from the rules, never the solution; solved once the grid is full with no clash; an append-only move log of up to 1,000 moves, replayed to check saved progress (undo history survives a reload); the outcome (solved, difficulty; no time recorded) and share text (`Sudoku #12 · Hard ✅`).
- Sudoku solver and grader (`generator/sudoku/`): an exhaustive uniqueness check, and a solver that uses only human techniques on pencil marks (singles, pairs and triples, pointing, box/line reduction, X-wing, swordfish, XY-wing and simple colouring), simplest first and never guessing, which grades a puzzle medium, hard or expert by the hardest technique it needs (a puzzle singles alone solve is graded easy and never published).
- Sudoku puzzle pool and maker (`generator/sudoku/`): six years of puzzles in `data/sudoku/pool.txt` (medium, hard and expert, each proven unique and graded by the human-technique solver, and each needing its grade's techniques several times: medium at least 3 times, hard at least twice), rebuilt with `pnpm puzzles:build-sudoku-pool`; a seeded pick of an unused puzzle of the day's difficulty; a validator for publishing (the day's difficulty, exactly the pool's entry), and a CI test that re-checks every pool puzzle.
- Sudoku on the server and in the browser (`games/sudoku/index.ts`, `app/games/sudoku/`, at `/sudoku` and `/sudoku/YYYY-MM-DD`): published hourly from the pool, players getting the givens and difficulty but never the solution; saved plays replayed with the rules (1,000 moves at most); stats for solves out of started puzzles, overall and for each difficulty; a mobile-first 9×9 grid with the day's difficulty above it, tap a cell then a digit on the number pad, Notes to pencil digits in, Clear and Undo, clashing digits in red with a message saying where the digit already is, a result panel, How to play and Share. On a keyboard, arrow keys move between cells, 1 to 9 fill one in, Backspace or Delete clears it and N toggles notes.
- Sum Strike solver and puzzle pool (`generator/sum-strike/`): an exhaustive uniqueness solver; a pool of six years of puzzles (20–26 struck cells, every row and column target at most 28, one solution each, found line by line without guessing in at most three sweeps) in `data/sum-strike/pool.txt`, rebuilt with `pnpm puzzles:build-sum-strike-pool`; a seeded pick of an unused pool puzzle; a validator for publishing, and a CI test that rebuilds the pool and re-solves every puzzle.
- Sum Strike on the server and in the browser (`games/sum-strike/index.ts`, `app/games/sum-strike/`, at `/sum-strike` and `/sum-strike/YYYY-MM-DD`): published hourly from the pool; saved plays replayed with the rules (1,000 moves at most); stats for solves out of started puzzles, mistake-free solves and restarts; a mobile-first grid with each row's target on its left and each column's above it, ticking once met, tap to strike or circle (a Strike out / Circle switch with an icon for each mode, flipped by pressing either half), struck digits greyed out with a line through them, circles in violet, lives as violet hearts, a short plain message for each mistake in a calm amber (never red), and a filled amber disc for the circle a mistake fixes (your own circles are violet outlines, so the two differ by shape, not only colour), Restart once out of lives, a result panel, How to play and Share. On a keyboard, arrow keys move between cells, Enter taps one, and O and X switch mode.
- Target rules (`games/target/`), the first number game: steps that combine two numbers with + − × ÷ (positive whole results only, exact division, each number used once); a play is started at the player's first step and then solved or not yet solved, and of the tries only the one that makes the target is saved (no banking, and no revealing a solution); re-validation of saved progress, including plays saved with banked tries before banking was removed; the outcome with numbers used and par ("On par"), streak qualification and share text.
- Target on the server (`games/target/index.ts`, registered in `games/rules.ts` and the catalog): the hourly run publishes Target puzzles from its first day, 29 Dec 2026, picked from the pool and checked to be exactly the pool's puzzle; a play is saved as started at the player's first step and then with its solving try, replayed with the rules, and never changes once solved; the home page and `GET /api/v1/games` list it; stats (`server/stats/target-stats.ts`) give a player's solves, solve % of started puzzles and puzzles on par, and each puzzle's solve rate of every player who started it and share of solves on par. The daily puzzle page and the puzzles API send players Target's numbers, target and par but never the solution (`publicDefinition` in the rules).
- Target game (`app/games/target/`, at `/target` and `/target/YYYY-MM-DD`): mobile-first number tiles and + − × ÷ keys (tap a number, an operator, then another number), each step written out ("100 × 8 = 800", also read out to screen readers), Undo and Reset within a try, the target with its par, a result panel ("Solved, on par!" with the player's own solution; the puzzle's solution is never shown), How to play and Share (`Target #12 🎯 · 4 numbers (par 3)`). On a keyboard, Backspace cancels a pick or undoes a step and + - * / pick the operator; when tiles disappear, focus moves to the new number. The first step saves the play as started, and a step that makes the target solves the puzzle and saves it, like the other games, offline included; the try in progress isn't saved.
- Target solver and puzzle pool (`generator/target/`): an exhaustive solver that finds every target from 101 to 999 a deal can make, with its par and one par solution; a pool of six years of playable puzzles (par 3–5, no deal more than 3 times) in `data/target/pool.txt`, rebuilt with `pnpm puzzles:build-target-pool`; a seeded pick of an unused pool puzzle; a cheap validator that replays a puzzle's solution with the game's rules, and a CI test that re-solves every pool puzzle.
- Puzzle generators and validators for both games: a seeded pick per date from the unused Guesswork answers or from the Wordsmith puzzle pool (`data/words/anagram-pool/`, every playable letter set worked out ahead of time with its exact word list, 20–80 words), never repeating an answer or a letter set. CI checks that every pool puzzle lists exactly the dictionary words its letters make, and that the pool matches the dictionary. Run them with `pnpm puzzles:generate` and `pnpm puzzles:validate`.

- Storage and API v1: D1 tables for puzzles, players and plays; publishing puzzles (numbered from each game's first day, duplicates and malformed definitions refused); an anonymous player cookie (`__Host-dailies_player`) for every visitor, with the player stored on their first save (looking around never writes, so crawlers and link previews don't create players; the old `dailies_player` cookie of a player from before the switch moves to the new name); the 7-day free window (older puzzles are locked, future ones are not available yet), following the player's local date (from the `__Host-dailies_tz` cookie, accepted only as an IANA zone name and never outside the dates on Earth); saving progress, re-checked on the server with the game's rules, which can only move forward (Wordsmith words found elsewhere are merged in), plus the daily-streak flag. Endpoints: `GET /api/v1/games` (each game with today's puzzle, the last week's puzzles, your play of each and your streak), `GET /api/v1/games/:game/puzzles/:date` (puzzle and your play) and `PUT /api/v1/games/:game/puzzles/:date/play`.
- Stats (`server/stats/`): a player's stats are worked out from their plays when asked for: per game, your current and best daily streak (puzzles played on their own day, following your local date) and puzzles played; Guesswork wins, win %, guess distribution and win streaks; Wordsmith puzzles done, words and pangrams found, best score and how many puzzles reached each milestone. Per puzzle, for everyone: players, completions, Guesswork solve rate and guess distribution, Wordsmith share done, average score and words and the share reaching each milestone (the browser keeps them for 60 s). A puzzle's stats come from its tally in the `puzzle_stats` projection (players, completions and each game's counts and sums, one row per puzzle), which every save that changes a play's outcome updates in the same D1 batch as the play; a tally that can't be trusted yet (none, one a save started, or one kept under older tally rules) is rebuilt from every play of the puzzle the first time it's read. Endpoints: `GET /api/v1/me/stats` and `GET /api/v1/games/:game/puzzles/:date/stats`.
- Stats page (`/stats`, linked from the header): per game, headed with its icon, played and current and best streaks; Guesswork wins, win %, win streaks and a guess distribution chart; Wordsmith puzzles done, words, pangrams, best score and how many puzzles reached each milestone. A new player is invited to play instead.
- Abuse protection: saving progress and asking for a puzzle's stats are rate-limited per player and per client address (an IPv6 address by its /64) with Cloudflare's Rate Limiting binding (no D1 writes to count requests): 30 saves and 5 stats requests per 10 s per player, 150 saves and 20 stats requests per 10 s per address, and 10 first saves (which store a new player) a minute per address. Over a limit the API answers `429` with `Retry-After`; the browser keeps the progress, waits, and sends the latest in one save, so nothing is lost, and the stats panel asks again when told to. A save that changes nothing isn't written.
- Puzzle publishing: an hourly Cron Trigger generates, validates and publishes every game's puzzles from yesterday (UTC), which is still today west of UTC, to 14 days ahead, at most 2 per game per run (earliest first), so each run stays far inside the Workers Free plan's 10 ms of CPU. Only puzzles that pass validation are published (a failing one is logged and skipped), answers and letter sets never repeat, and each run only fills in missing days.

Planned:

- The latest 7 days of puzzles free to play; older puzzles in a paid archive later
- Accounts that claim anonymous players, so progress and streaks follow a signed-in player across devices

## Architecture

- [React Router v8](https://reactrouter.com) app (server-rendered) on **Cloudflare Workers**, built with the Cloudflare Vite plugin
- **Cloudflare D1** for puzzles, players and plays
- An hourly **Cron Trigger** keeps the next 14 days of puzzles generated, validated and published
- **Workers Rate Limiting** bindings (`ratelimits` in `wrangler.jsonc`, mirrored in `server/api/rate-limit-settings.ts` and checked in `server/api/rate-limits.ts`) cap saves, first saves and puzzle stats requests per player and per client address
- Runs on the **Workers Free** plan (see [Free plan limits](#free-plan-limits))
- **Tailwind CSS v4**, **TypeScript**, **oxlint** + **oxfmt**, **Vitest** and **Playwright**
- GitHub Actions runs checks on every PR and deploys `main` to production

The code is organised by domain (see [PLAN.md](PLAN.md) §1.4–1.5):

| Folder | What's in it |
|---|---|
| `games/` | Pure game rules, shared by the UI, the server and the puzzle generator: each game exports one `GameRules` object (`games/game-rules.ts`, including `publicDefinition`: what players get of a puzzle, in the API and on its page) from `games/<game>/index.ts`, `games/rules.ts` lists them by slug, and `games/catalog.ts` holds each game's name and dates. Games whose progress is a log of moves on a board (Sum Strike, Sudoku) build it with `games/move-log.ts` |
| `server/` | Bounded contexts: Puzzle Catalog, Access, Players, Plays, Stats, plus `today/` (the home page's read model, composed from their services) and the `/api/v1` adapters |
| `generator/` | Puzzle generators and validators (pure, also bundled into the Worker); `generator/node/` holds the Node-only CLI and word-list tooling |
| `data/words/` | Word lists (Guesswork answers and guesses, Wordsmith dictionary) with their sources and licences, and the Wordsmith puzzle pool built from the dictionary |
| `data/target/` | The Target puzzle pool, built by the solver |
| `data/sum-strike/` | The Sum Strike puzzle pool, built by the solver |
| `data/sudoku/` | The Sudoku puzzle pool, built with the uniqueness check and the human-technique grader |
| `app/` | React Router routes and components; each game's UI lives in `app/games/<game>/`, with a `ui.tsx` (theme, icon, rules for How to play, the game's stats) that pages outside the game use through `app/games/index.ts`. `app/auth/` holds signing in: the auth client, the session for each request and the header's account menu |
| `workers/app.ts` | Worker entry point |
| `migrations/` | D1 migrations (database `dailies`, binding `DB`) |
| `test/` | Worker tests: the built Worker, exercised through HTTP in `workerd`, signing in through the auth client's fake auth service (started in Node by `test/fake-issuer-setup.ts`); `test/without-sign-in/` runs without sign-in set up, as production is until it goes live |
| `e2e/` | Playwright tests against `vite preview` and the fake auth service (a second web server, on the next port), on the local D1 database (migrated, and every game's puzzles published by the scheduled handler, first), with the server's `request.cf` time zone pinned to UTC so a first visit's date doesn't depend on where the tests run |

## Development

Requirements: Node 24 (see `.nvmrc`) and pnpm.

The auth client, `@questionablefocus/auth-client`, comes from GitHub Packages (`.npmrc`), which needs a GitHub token that can read packages, even to install:

```sh
gh auth refresh -s read:packages                  # once
NODE_AUTH_TOKEN=$(gh auth token) pnpm install     # each time, inline, so the token is never a stale one
NODE_AUTH_TOKEN=$(gh auth token) pnpm add <package>
```

CI uses the workflow's own token (`packages: read`), which the package must grant Read to this repo under "Manage Actions access".

```sh
NODE_AUTH_TOKEN=$(gh auth token) pnpm install
cp .dev.vars.example .dev.vars  # local secrets (PUZZLE_SEED_SECRET)
pnpm db:migrate:local   # apply D1 migrations to the local database
pnpm puzzles:publish:local  # publish today's puzzles and 14 days ahead locally, via the Worker's scheduled handler
                            # (runs it a few times, as each run publishes at most 2 puzzles per game)
                            # add --from YYYY-MM-DD to backfill past puzzles (archive, streaks)
pnpm dev                # http://localhost:5173, served by workerd with local bindings
```

Checks (run all four before pushing):

```sh
pnpm lint          # oxlint
pnpm format        # oxfmt (pnpm format:check in CI)
pnpm typecheck     # generates Worker and route types, then tsc -b
pnpm test          # builds the Worker, then Vitest: domain tests (node) and Worker tests (workerd)
pnpm e2e           # Playwright on the local database (run `pnpm exec playwright install chromium` once first)
pnpm words:build   # rebuild data/words/ from the pinned upstream sources
pnpm puzzles:build-pool  # rebuild the Wordsmith puzzle pool from the dictionary (after words:build)
pnpm puzzles:build-target-pool  # rebuild data/target/pool.txt with the Target solver
pnpm puzzles:build-sum-strike-pool  # rebuild data/sum-strike/pool.txt with the Sum Strike solver
pnpm puzzles:build-sudoku-pool  # rebuild data/sudoku/pool.txt (several minutes, on worker threads)
pnpm puzzles:generate --game anagram --from 2027-01-01 --days 7 > puzzles.json
pnpm puzzles:validate puzzles.json
```

`pnpm e2e` serves the app on port 4180 and the fake auth service on 4181, and reuses servers already running there. When several worktrees run end-to-end tests at once, give each its own pair of ports, for example `PLAYWRIGHT_PORT=4182 pnpm e2e`.

To sign in locally, point the build at an auth service on localhost with `LOCAL_AUTH_ISSUER`, and set `DAILIES_CLIENT_SECRET` in the environment to the secret that auth service has for Dailies (`vite.config.ts` turns both into vars, which production never gets this way; keep the secret out of `.dev.vars`, which would win). The quickest is the end-to-end tests' fake, which signs anyone in without asking: `node --import ./generator/node/resolve-extensionless-imports.ts e2e/support/start-fake-auth-service.ts http://localhost:5173 http://localhost:5174` then `LOCAL_AUTH_ISSUER=http://localhost:5174 DAILIES_CLIENT_SECRET=<the secret in test/fake-dailies-app.ts> pnpm dev`. To use the real sign-in pages, run the auth repo locally (its `docs/integrating-an-app.md`, "Local development") and set `LOCAL_AUTH_ISSUER` to it. Sign in with Chrome or Firefox: Safari doesn't treat `http://localhost` as secure for `__Host-` cookies.

### Free plan limits

The Questionable Focus account is on the Workers Free plan, so Dailies has to fit its limits:

- **10 ms of CPU per request and per Cron Trigger run.** Nothing on the request path parses a word list: Guesswork guesses are binary-searched in the bundled list's text, and a Wordsmith puzzle carries its own words. The publishing run never searches the dictionary: it picks from the precomputed pool, loading only the pool's letter-set index and the shard holding the puzzle it picked, makes at most 2 puzzles per game, and reads earlier answers and letter sets from the `repeat_key` index rather than parsing definitions. A run with nothing missing makes two small D1 queries and loads nothing.
- **D1: 5 million rows read and 100,000 rows written a day, shared by every Questionable Focus project on the account.** Every query goes through an index: a page reads the player, today's puzzle and that player's plays of each game (about one row per day they've played); saving a play reads 3–5 rows and writes 1 row to update a play, 5 to start one and 7 for a new player and play (rows with their indexes), and none when nothing changed, plus 1 row written to its puzzle's stats tally when the save changes what the play adds to it: starting a play, finishing or solving it, a Sum Strike restart, and every Wordsmith save that finds words; a puzzle's stats read its tally, 1 row, where they used to read every play of the puzzle on each recount (rebuilding a tally that can't be trusted reads every play once); a publishing run reads about 16 rows per game, plus each earlier puzzle's repeat key (from the index alone) on the run that publishes a new day.
- **100,000 requests a day**, and saves are most of them, so the browser batches them: progress goes 5 seconds after the player's last move rather than on every move, at least every 30 seconds during non-stop play (and at once when the play starts counting, or the page is hidden or closed). In a modelled solve played through the UI, a Sudoku with notes (285 moves) went from 285 saves to 67 and a Sum Strike (23 moves) from 23 to 8; non-stop play is a save every 30 seconds (10 for a Sudoku with a move a second). Every save that updates a play is also a D1 row written. The Worker is about 2.4 MB (680 KB gzipped, of the 3 MB the Free plan allows; the Sudoku pool is 373 kB of it).
- **Rate limits** keep one client from spending those budgets quickly: saves, first saves and puzzle stats requests are capped per player and per address (see PLAN.md's decisions log, 2026-12-30). They count over 10 or 60 seconds, so they slow abuse rather than cap a day of it: one address with enough players made beforehand, each starting new plays, could still use up the D1 writes in about 22 minutes, one IPv6 /64 without them in about 50 and one cookie in about 9 hours (a daily cap is PLAN.md's open question 8). Puzzle stats read one row each, so there are no recounts left to bound.

To see a Cron Trigger run's CPU time and outcome in production, use the Worker's **Logs** (Workers Logs, `observability` is on) or `pnpm exec wrangler tail dailies --format json`, which shows each scheduled event's `outcome` (`ok`, `exception`, or `exceededCpu`), its logs ("Published N puzzles, skipped N, N games failed") and exceptions.

TypeScript is split in two: `tsconfig.node.json` (tooling, scripts, generator, e2e) and `tsconfig.cloudflare.json` (app, Worker, `server/`, Worker tests). `games/` is in both, because the UI, the server and the generator all use it.

## Deployment

Merges to `main` deploy to production on Cloudflare (account "Questionable Focus", custom domain `dailies.questionablefocus.com`). The `deploy-production` CI job applies D1 migrations, builds, runs `wrangler deploy`, then checks that `/api/health` reports the new commit.

To deploy by hand: `pnpm db:migrate:production && pnpm deploy:production` (needs `wrangler login` with access to the account).

After any rollback to a version from before the stats projection (before migration `0003`'s code), saves stop updating the tallies, so once the projection is deployed again, mark every tally for a rebuild: `pnpm exec wrangler d1 execute DB --remote --command "UPDATE puzzle_stats SET tally_version = NULL"`. Each puzzle is then rebuilt from its plays the next time its stats are read.

### GitHub secret

CI deploys need one repository secret, `CLOUDFLARE_API_TOKEN`. The deploy job fails with a clear error if it's missing, and only the steps that talk to Cloudflare (that check, migrations and `wrangler deploy`) see it. Actions are pinned to commit SHAs, kept up to date by Dependabot. Create it as an account API token limited to the Questionable Focus account and the `questionablefocus.com` zone, with:

| Scope | Permission | Used for |
|---|---|---|
| Account | Workers Scripts: Edit | Deploys |
| Account | D1: Edit | Migrations |
| Zone (`questionablefocus.com`) | Workers Routes: Edit | The `dailies.questionablefocus.com` custom domain |

The account ID is set in `wrangler.jsonc`, so no account ID secret is needed.

### Worker secret

`PUZZLE_SEED_SECRET` seeds puzzle generation. Each puzzle's seed is an HMAC-SHA256 of `<game>:<date>` keyed with it, so nobody can work out future answers from the source and word lists. Set it once, and never change it once puzzles are published: the same secret always generates the same schedule, so changing it would mean puzzles that are already published no longer match what the generator produces.

```sh
openssl rand -base64 32 | pnpm exec wrangler secret put PUZZLE_SEED_SECRET
```

`DAILIES_CLIENT_SECRET` (with `AUTH_ISSUER` in `vars`) turns signing in on. Neither is set yet: PLAN.md, "Signing in", has the go-live steps.

Without `PUZZLE_SEED_SECRET`, the hourly publishing run fails without publishing anything. Locally it comes from `.dev.vars` (copy `.dev.vars.example`). `pnpm puzzles:generate` reads it from the environment.
