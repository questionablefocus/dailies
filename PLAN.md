# Build Plan

How we get from an empty repo to a collection of free daily puzzles at `dailies.questionablefocus.com`, in small PRs that each ship something usable.

- **Part 1**: direction (product, architecture, domain model)
- **Part 2**: roadmap
- **Part 3**: open questions
- **Decisions log** at the bottom

---

## Part 1: Direction

### 1.1 Product

- A home page with one card per game. Each game has one new puzzle per day.
- Free to play, no ads. The latest 7 days of puzzles are free. Older puzzles (the archive) will later be unlocked by a one-time payment.
- Mobile-responsive website first. Native iOS and Android apps come later, so the server exposes a versioned JSON API (`/api/v1`) that the apps can reuse.
- No accounts yet. Every visitor gets an anonymous player identity (a long-lived cookie) on their first visit; the player is stored when they first save progress, so crawlers and link previews never create players. Accounts will later claim an anonymous player so progress follows the user across devices.
- Stats per player: a daily streak per game plus game-specific stats. The same data is aggregated globally (for example "62% of players solved today's puzzle").

### 1.2 Games at launch

| Game | Slug | Summary |
|---|---|---|
| **Guesswork** | `word-guess` | Guess the hidden 5-letter word in 6 tries. Each guess marks letters as correct, present elsewhere, or absent. |
| **Wordsmith** | `anagram` | 7 letters. Find as many words (4+ letters) as possible. Letters may be reused. No time limit. Milestones mark progress. |

Number games (for example "reach the target using these numbers") come after launch. The game catalog is designed so a new game is a new folder plus a registry entry.

Guesswork has its own layout and naming, with the green/yellow/grey palette the user chose (see the decisions log). It shares the guessing mechanic with other games in the genre but is not a copy of any one of them.

#### Guesswork rules

- The answer is a common 5-letter word from a curated answer list. Answers never repeat.
- A guess must be a 5-letter word from the (larger) valid-guess list.
- Feedback per letter: `correct` (right place), `present` (in the word, wrong place), `absent`. Duplicate letters follow the standard rule: a letter is marked `present` only as many times as it appears unmatched in the answer.
- 6 guesses. Win or lose, the puzzle is finished.

#### Wordsmith rules

- A puzzle is 7 distinct letters. Words must be 4+ letters, use only those letters, and may reuse letters.
- At least one **pangram** (a word using all 7 letters) exists in every puzzle.
- Accepted words come from a curated dictionary of common words (no obscure, offensive or proper nouns). The puzzle definition contains every accepted word, so the client can check words offline.
- Scoring: 4-letter word = 1 point, longer words = 1 point per letter, pangram bonus +7.
- Milestones are thresholds as a share of the puzzle's maximum score, so every puzzle has goals that suit its size:

  | Milestone | Share of max score |
  |---|---|
  | Warming up | 0% |
  | Getting going | 5% |
  | On a roll | 15% |
  | Wordy | 30% |
  | Wordsmith | 50% |
  | Lexicon | 75% |
  | Every word | 100% |

#### Target rules (first number game, after launch)

Slug `target`, working name **Target**. A number puzzle in the "reach the target" genre with its own rules and look.

- A puzzle is **six numbers** and a **target** from 101 to 999. The numbers are drawn from small numbers (1–10, each at most twice) and large numbers (0–4 of 25, 50, 75, 100, each at most once).
- The player combines two of their numbers with `+`, `−`, `×` or `÷` to make a new number, which replaces the two. Results must be positive whole numbers (no fractions, zero or negatives). Each number can be used once; not every number has to be used.
- **Goal:** make the target exactly. Every puzzle is proven solvable exactly before it is published.
- No time limit. A play is solved or not yet solved: the player works on one try, undoing steps or resetting it freely, and a step that makes the target solves the puzzle. A try has at most 5 steps, since six numbers can only be combined five times, and ends as soon as a step makes the target. The play is saved when the player makes their first step (so solve % counts everyone who tried) and again at the solve; the try in progress isn't saved, and there is no banking (removed at the user's request).
- Numbers used = the starting numbers that went into the result that made the target (dead-end steps don't count).
- **Par** is the fewest numbers needed to reach the target (found by the solver). Solving with par numbers earns the "On par" milestone.
- There is no giving up and no revealing a solution (removed at the user's request): the puzzle finishes only when it is solved.
- Streak: a play counts once it is solved on the day, like Strikeout.
- Outcome: `{ solved, numbersUsed, par }`, with `numbersUsed` null until solved. `par` is copied from the puzzle so Stats can judge "On par" without reading the Puzzle Catalog. Outcomes stored before banking was removed also have `tries`, `revealed` (always false) and `closestAway`; only `solved`, `numbersUsed` and `par` are read, so they still count.
- Share: `Target #12 🎯 · 4 numbers (par 3)` once solved; nothing to share before. No numbers or steps are shared.
- Definition: `{ "numbers": [...6], "target": 812, "par": 3, "solution": [steps] }`, where `solution` is one par solution, so a validator can check it cheaply by replaying it. Unlike the Guesswork answer, it is not sent to the browser: nothing there shows it, and play doesn't need it (`targetRules.publicDefinition` leaves it out of the daily puzzle page, while the maker and validator read the stored definition).
- Progress: `{ "started": true, "steps": [steps] }`: `started` once the player has made a step, and `steps` the try that made the target (none before a solve). Before the first step it is `{ "started": false, "steps": [] }`, which is never saved, since a play with no moves never is. A started play never goes back, and a solve never changes once saved. Progress saved before banking was removed, `{ "tries": [ [steps], ... ], "revealed": false }`, is still read, on the server and in the browser, by the same reader that checks new saves: a solve was always the last try, so a play whose last try made the target reads as solved by that try, and any other as started but not yet solved (`{ "started": true, "steps": [] }`, so the player can still solve it). Stored rows aren't rewritten; a play moves to the new shape when it is next saved. Each step is `{ "left", "operator", "right" }` and is re-checked by the server. `left` and `right` are number ids, not values, so equal numbers never make "numbers used" ambiguous: within a try, 0–5 are the starting numbers in puzzle order and each step's result gets the next id (6, 7, …). Undo pops the last step, and the puzzle's `solution` uses the same ids. Operators are stored as ASCII `+`, `-`, `*`, `/` and shown as + − × ÷.
- Generation: the solver is too heavy for a 10 ms cron run, so a pool of puzzles (numbers, target, par, one solution) is built ahead of time (`data/target/pool.txt`, no deal more than 3 times), checked in CI by re-solving every entry, and bundled into the Worker as a data file loaded only by publishing runs that need it. Publishing makes a seeded pick of an unused pool entry. Repeat key: the numbers largest first, then the target, such as `100 8 7 5 3 2 803` (how a pool line starts, so the pool's keys need no parsing). Difficulty bounds: par from 3 to 5.

#### Strikeout rules (second number game, after Target)

Slug `sum-strike` (named after the mechanic, so a rename doesn't change URLs or stored rows), working name **Strikeout**. A logic puzzle in the "delete numbers to hit the sums" genre, with its own name and look. The user asked for it on 2026-12-29.

- A puzzle is a **7×7 grid** of digits 1–9. Each row and each column has a **target sum**.
- The player **strikes out** (deletes) cells so that the digits left in every row and every column add up to that row's and column's target.
- Every puzzle has **exactly one** keep/strike pattern that meets every sum, proven by an exhaustive solver before it is published. Every puzzle can be solved by line-by-line deduction, without guessing: settling, one row or column at a time, only the cells every remaining pattern for that line agrees on solves the whole grid. A wrong guess costs a life, so no puzzle should need one.
- The player can **circle** a cell to mark that they are confident it stays. Circling is only a note: it doesn't affect checking, and a circled cell can't be struck out until it is uncircled.
- A row or column shows as complete when its remaining digits hit its target.
- The puzzle is **solved** when every row and column sum is met (by uniqueness, that is exactly the solution). Solving finishes the puzzle and counts toward the streak.
- **Mistakes and lives** (decided by the user, 2026-12-29): the player has **three lives**. Striking out a cell that belongs to the solution is a **mistake**. The strike is not applied, the cell is marked as kept (a fixed circle that can't be uncircled), and one life is lost. Because a wrong strike is never applied, every struck cell is correct, so there is no restore action.
- **Out of lives:** when the third life is lost, the board locks and the player can **restart** the puzzle. Restarting clears the board and resets the lives to three. Losing all lives doesn't finish the puzzle; only solving does.
- Outcome: `{ solved, mistakes, restarts }`, where `mistakes` is counted in the current attempt (since the last restart). Stats can then show solves with no mistakes and how often players restart. Strikeout only finishes when solved, so its solve rate is out of started plays, not finished ones.
- Share: `Strikeout #12 ✅ solved · ❤️❤️🤍` (lives left in the solving attempt), plus ` · N restart(s)` if any. No grid is shared.
- Definition: `{ "grid": [[7 digits] x 7], "solution": [[keep: boolean] x 7] }`. Row and column targets are derived from the grid and the solution, so they can never disagree. Like the other games, the solution is sent to the browser so play works offline.
- Progress: an append-only **move log**, `{ "moves": [{ "cell": [row, column], "action": "strike" | "circle" | "uncircle" } | { "action": "restart" }] }`. The server replays it to check every move is legal and to derive the grid state. The state is derived from the moves after the last `restart`. A move must be legal in that state: strike an unstruck, uncircled cell (applied if the cell is struck in the solution, otherwise a mistake that circles the cell); circle an unstruck, uncircled cell; uncircle a circled cell that wasn't marked by a mistake; `restart` only once all three lives are lost. Nothing else is accepted while out of lives, and nothing is added after a solve. A log over 1,000 moves is invalid (`422`); the browser refuses moves past the cap instead of saving a log that will be rejected. This keeps progress append-only like the other games, even though circles can be toggled and the board can be restarted.
- Generation: build a grid and a hidden keep/strike pattern, then derive the targets. Keep only grids the solver proves have a unique solution that can be found line by line, without guessing, within a difficulty band (for v1, the number of struck cells). Like Target, this is too heavy for the 10 ms cron, so it uses a pre-built, CI-checked pool bundled as a data file and picked with the seeded HMAC. Repeat key: the grid and solution as a string.

#### Sudoku rules (third number game, after Strikeout)

Slug `sudoku`, name **Sudoku** (a generic puzzle name). The user asked for it on 2026-12-29.

- Classic 9×9 Sudoku: fill every row, column and 3×3 box with the digits 1–9. Every puzzle has **exactly one solution**, proven by a solver before it is published.
- **One puzzle a day, with the difficulty rotating through the week** (decided by the user): Monday–Tuesday **medium**, Wednesday–Friday **hard**, Saturday–Sunday **expert**. `difficultyOn(date)` lives in `games/sudoku` and uses the weekday of the `YYYY-MM-DD` itself (no time zone), so the generator, validator and UI always agree. One streak.
- **Difficulty is graded by technique**, using a solver that only uses human techniques. A puzzle's grade is the hardest technique the solver needs when it always applies the simplest available one first. Medium: naked and hidden singles, naked and hidden pairs, and pointing. Hard: those plus triples, box/line reduction and X-wing. Expert: those plus exactly swordfish, XY-wing and simple colouring. Never guessing or backtracking, so every published puzzle can be solved by logic alone.
- **Free play** (decided by the user): no lives and no penalty. The player can place a digit, clear a cell, toggle pencil-mark notes, and undo. Clashes (the same digit twice in a row, column or box) are highlighted from the rules, never from the hidden solution, as on paper. The puzzle is **solved** when the grid is full with no clashes (by uniqueness, exactly the solution). Solving finishes the puzzle and counts toward the streak.
- Outcome: `{ solved, difficulty }`, with `difficulty` copied from the puzzle so Stats doesn't read the Puzzle Catalog. No time to solve is recorded or shown (decided by the user, 2026-12-30).
- Share: `Sudoku #12 · Hard ✅` (no grid shared).
- Definition: `{ "givens": "81 characters, 0 = empty", "solution": "81 characters", "difficulty": "medium" | "hard" | "expert" }`. Unlike the other games, the solution is **not** sent to the browser (the coordinator's decision, 2026-12-30): the rules never read it, since clashes and solving come from the grid, so `publicDefinition` leaves it out (players get `{ givens, difficulty }`) and play still works offline.
- Progress: an append-only **move log**, `{ "moves": [{ "cell": 0–80, "action": "place", "digit": 1–9 } | { "cell", "action": "clear" } | { "cell", "action": "note", "digit" }] }`. Undo is its own move, `{ "action": "undo" }`, and the rules replay the log as a stack, so undo history survives a reload. A move must change the state: `place` on a non-given cell (replacing any digit), `clear` on a filled non-given cell, `note` on an empty non-given cell. Placing a digit hides but keeps the cell's notes; clearing shows them again. Notes never change automatically. The server replays the log: givens can't be changed, and nothing is added after a solve. A log over 1,000 moves is invalid (`422`); the browser refuses moves past the cap and says so.
- Generation: one pre-built, CI-checked pool (reusing `generator/puzzle-pool.ts`) with a difficulty per entry. Each entry is proven unique and graded by the human-technique solver, and the pool builder never makes an entry by transforming another. Makers' `generate`/`validate` gain the puzzle's date: generation picks with the seeded HMAC among unused entries of `difficultyOn(date)`, and validation refuses a definition whose `difficulty` isn't `difficultyOn(date)` or that isn't exactly the pool's entry. `parsePuzzle` checks the solution is a valid grid that agrees with the givens. The generator's validator must also refuse a grid where all 81 cells are givens (there would be nothing to play); `parsePuzzle` allows it. Repeat key: the givens string. Stats: solve rate per difficulty, out of started plays (free play only finishes when solved).

### 1.3 Puzzle generation and validation

- Puzzles are generated ahead of time by deterministic generators (seeded by game + date, keyed with a secret so future puzzles can't be computed from the source), validated, then published.
- **Validation is mandatory before publishing.** A validator proves the puzzle is solvable and well formed:
  - Guesswork: answer is 5 lowercase letters, in the answer list and not used before. Every answer being in the guess list is checked over the whole list in CI.
  - Wordsmith: 7 distinct sorted letters, not used before, and exactly the puzzle pool's puzzle for those letters. The pool (`data/words/anagram-pool/`, built by `pnpm puzzles:build-pool`) holds every playable letter set, and CI checks every pool puzzle against the dictionary: every listed word is 4+ letters, uses only the puzzle's letters and is in the dictionary; the word list is *exactly* the set of dictionary words the letters can make (nothing missing, nothing extra); at least one pangram; word count and max score within playable bounds (20–80 words, 50–400 points). CI also fails if the pool no longer matches the dictionary.
- A Worker **Cron Trigger** runs hourly and tops up the schedule so yesterday (UTC, still today west of UTC), today and the next 14 days are always published, at most 2 puzzles per game per run. The same generator and validator run from a CLI (`pnpm puzzles:generate`, `pnpm puzzles:validate`) for local work and backfills.
- Word lists live in `data/words/` with their source and licence noted. They are bundled into the Worker at build time.

### 1.4 Architecture

Mirrors `questionablefocus/hiking` so both projects share tooling and habits.

- **Cloudflare Workers** running a **React Router v8** app (framework mode, server rendering), via the Cloudflare Vite plugin.
- **D1** (SQLite) for storage. Plain SQL migrations in `migrations/`. No ORM; each bounded context owns its repository code.
- **Tailwind CSS v4** for styling.
- **TypeScript** everywhere. **oxlint** and **oxfmt** for linting and formatting. (No Python, so no ruff. Add it if Python tooling appears.)
- **Vitest** for domain and Worker tests (Worker tests run in `workerd` via `@cloudflare/vitest-plugin`), **Playwright** for end-to-end tests.
- **GitHub Actions**: lint, format, typecheck, tests on every PR; deploy to production on merge to `main`.
- Production: `dailies.questionablefocus.com` (Cloudflare custom domain on the Questionable Focus account).

#### Code layout

```
app/                 React Router UI: routes, components, styles
workers/app.ts       Worker entry: fetch (React Router) + scheduled (puzzle top-up)
games/               Pure game rules per game. No IO. Shared by UI, server and generator.
  word-guess/        puzzle definition, guess evaluation, game state, share text
  anagram/           puzzle definition, word checks, scoring, milestones, progress, outcome, share text
  target/            puzzle definition, steps, progress (the solving try), outcome, share text
  catalog.ts         registry of games (slug, name, tagline, launch date)
server/              Bounded contexts (application services + D1 repositories)
  puzzles/           Puzzle Catalog: publish and look up puzzles
  access/            Access policy: which puzzles a player may open (free window, later entitlements)
  players/           Player identity (anonymous today, accounts later)
  plays/             A player's attempt at a puzzle: progress and outcome
  publishing/        Tops up published puzzles (Cron Trigger), via the generator and the Puzzle Catalog
  stats/             Read models: player streaks and stats, global puzzle stats
  today/             Read model for the home page and /api/v1/games: today's puzzle, play and streak per game
  api/               HTTP adapters for /api/v1
generator/           Puzzle generators and validators (pure); generator/node/ has the CLI and word-list tooling
data/words/          Word list sources
data/target/         Target puzzle pool, built by the solver
migrations/          D1 migrations
test/                Worker integration tests
e2e/                 Playwright tests
```

### 1.5 Domain model

Bounded contexts are kept independent: each owns its tables, no foreign keys across contexts, and contexts talk through application services, not each other's tables. A context refers to another's entities by ID only.

```
 Puzzle Catalog ──(puzzle id, game, date)──▶ Plays ◀──(player id)── Players
       ▲                                        │
       │ (is this puzzle open to this player?)  ▼
     Access ◀── (later) Entitlements          Stats (read models over Plays)
```

#### Game Catalog (code, not a table)

`games/catalog.ts`: slug, display name, tagline, the date puzzle #1 was published. Game rules live with each game.

#### Puzzle Catalog: `puzzles`

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | ULID |
| `game` | TEXT | game slug |
| `puzzle_date` | TEXT | `YYYY-MM-DD`, the day this puzzle is the daily |
| `number` | INTEGER | sequential per game (#1, #2, ...) |
| `definition` | TEXT (JSON) | game-specific, validated by that game's schema |
| `generator_version` | TEXT | which generator produced it |
| `repeat_key` | TEXT | what may never repeat in the game: the Guesswork answer, the Wordsmith letter set (sorted letters) |
| `created_at` | TEXT | ISO timestamp |

Unique `(game, puzzle_date)`, `(game, number)` and `(game, repeat_key)`, so answers and letter sets never repeat by database rule. Puzzles are immutable once published.

Puzzle definitions (owned by each game in `games/<game>/puzzle.ts`):

- Guesswork: `{ "answer": "crane" }`
- Wordsmith: `{ "letters": ["a","c","e","l","n","r","t"], "words": ["...all accepted words..."], "pangrams": ["central"], "maxScore": 123 }`

#### Players: `players`

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | ULID, from the HttpOnly `__Host-dailies_player` cookie issued on the first visit; the row is created on the first save |
| `created_at` | TEXT | |
| `last_seen_at` | TEXT | The day of the player's latest save (updated at most once a day) |

Later: an `accounts` table and an `account_players` link, so an account can claim one or more anonymous players. Nothing else changes, because every other context refers to `player_id` only (Social, later, refers to accounts and asks Accounts for their players).

#### Plays: `plays`

One row per player per puzzle. It holds the player's progress and the outcome when finished. It keeps a snapshot of the puzzle's identity (`game`, `puzzle_date`) so Stats never needs to read the Puzzle Catalog.

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | ULID |
| `player_id` | TEXT | |
| `puzzle_id` | TEXT | |
| `game` | TEXT | snapshot |
| `puzzle_date` | TEXT | snapshot |
| `status` | TEXT | `in_progress` \| `finished` |
| `progress` | TEXT (JSON) | game-specific: guesses, or words found |
| `outcome` | TEXT (JSON) | game-specific, set as the play advances: `{ "solved": true, "guesses": 4 }` or `{ "words": 23, "score": 61, "milestone": "wordy", "pangramsFound": 1 }` |
| `on_the_day` | INTEGER | 1 if this play qualified for the streak on the puzzle's own date (player's local date) |
| `started_at`, `updated_at`, `finished_at` | TEXT | |

Unique `(player_id, puzzle_id)`. Each game's rules decide when progress is valid (re-checked on the server) and when a play counts for the streak:

- Guesswork: counts when finished (win or lose).
- Wordsmith: never "finishes" (no time limit); counts once the player reaches the first scoring milestone ("Getting going").

#### Stats (read models, no tables at launch)

Computed from Plays when requested, cached at the edge for global aggregates. A player has at most one play per game per day, so this stays cheap for years. If it gets slow we add projection tables fed by Plays; the API won't change.

- Per player, per game: current streak, best streak, puzzles played.
  - Guesswork: wins, win %, guess distribution (1–6, X), current and best win streak.
  - Wordsmith: total words found, pangrams found, best milestone per puzzle and how often each milestone was reached.
- Global, per puzzle: players, completions, and game-specific aggregates (Guesswork: solve rate, guess distribution; Wordsmith: average score, share reaching each milestone).

#### Friends (after Accounts; asked for by the user on 2026-12-29)

A separate **Social** context. It refers to accounts by ID only and owns its own tables. To show results it asks Accounts for each friend account's player IDs, then makes one Plays call for those players and the day's puzzles. If an account has several plays of a puzzle (several devices), it shows the one that counts toward the streak, otherwise the latest. The viewer's own spoiler gate uses all of their account's players. Friends are capped (e.g. 100), so a view reads about 3 × friends rows.

- **Friend codes:** once user accounts exist, every account gets a unique **5-character code** of uppercase letters and digits, used to add friends. Suggested alphabet: 32 characters without the look-alikes `0 O 1 I` (about 33.5 million codes), so codes are easy to read out and type. A code is generated randomly, not from the account ID, and is unique (`friend_codes(account_id PK, code UNIQUE)`).
- **Adding friends:** a player enters a friend's code. Friendship is **mutual** (decided by the user): a friend request that the other player accepts, so nobody is added without agreeing. Tables: `friend_requests(from_account_id, to_account_id, created_at)` with PK(from, to); on accept, one D1 batch deletes the request and inserts `friendships(account_id, friend_account_id, created_at)`, PK on both columns, one row per direction. Self-adds are rejected; crossed requests auto-accept. Either friend can remove the other, and the recipient can decline. Pending outgoing requests are capped (e.g. 20). Deleting an account deletes its friend code, requests and friendships through a Social service call.
- **Names:** friends see a display name owned by Social (or Accounts). A code lookup returns nothing beyond whether a request was sent, so codes can't be used to find out who someone is.
- **Seeing friends' results:** for the day's puzzle in each game, a player sees how each friend did, using each game's outcome summary (for example "Solved in 4", "Wordy · 23 words", "On par"). To avoid spoilers, friends' results for a puzzle show only once the viewer's own play counts toward the streak (`countsTowardStreak`), checked on the server; the API never returns friends' results before then. Nothing beyond the outcome is shown: no guesses, words or steps.
- **Abuse:** 5-character codes can be guessed by brute force, so looking up a code is rate-limited per account and per IP (with Cloudflare's Rate Limiting binding, not a D1 write per lookup), and a request needs the other player's acceptance. Codes can be regenerated.
- **Later (growth):** friend leaderboards (streaks, weekly solve counts), share links that pre-fill a friend code, and invite prompts after a solve, to encourage sharing and invites.

#### Access

A pure policy: `canOpen(puzzle, player, today)`. At launch: puzzles dated from `today − 6` to `today` are open to everyone; future puzzles are never open; older puzzles are `locked` (shown as "coming soon: archive"). Later, an Entitlements context (payments) adds "archive unlocked" without touching Puzzle Catalog or Plays.

#### Dates and time zones

The daily puzzle follows the player's **local** date, like most daily games. The client sends its local date; the server accepts any date that is "today" somewhere on Earth (UTC−12 to UTC+14) and never serves a puzzle beyond that. Pages and reads follow the `__Host-dailies_tz` cookie, accepted only as an IANA zone name and clamped to the dates on Earth, so it can't open a locked puzzle.

### 1.6 API (v1)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | status + deployed commit |
| GET | `/api/v1/games` | game catalog + today's puzzle and the last 7 days' puzzles per game, with this player's plays and streak |
| GET | `/api/v1/games/:game/puzzles/:date` | puzzle definition (if open) + this player's play |
| PUT | `/api/v1/games/:game/puzzles/:date/play` | save progress (server re-validates with the game rules) |
| GET | `/api/v1/me/stats` | this player's stats, all games |
| GET | `/api/v1/games/:game/puzzles/:date/stats` | global stats for a puzzle |

The web UI uses the same application services through React Router loaders and actions.

---

## Part 2: Roadmap

Each line is one small PR (aim for well under ~500 changed lines of hand-written code, excluding word lists and lockfiles).

### Milestone 1: initial version live

- [x] **Foundation**: plan, README, tooling (pnpm, TypeScript, oxlint, oxfmt, Vitest), CI for lint/format/typecheck/tests
- [x] **App skeleton + deploy**: React Router on Workers, Tailwind, `/api/health`, D1 database, CI deploy, live at `dailies.questionablefocus.com`
- [x] **Guesswork rules** (`games/word-guess`): guess evaluation, game state, share text
- [x] **Wordsmith rules** (`games/anagram`): word checks, scoring, milestones
- [x] **Word lists + generators + validators** (`generator/`, `data/words/`), CLI
- [x] **Persistence**: D1 schema for puzzles, players, plays; repositories; access policy; API v1
  - [x] Schema, Puzzle Catalog, Players, Access, read endpoints, local seed
  - [x] Plays: save progress, re-validated by the game rules
- [x] **Puzzle publishing**: Cron Trigger tops up 14 days; initial publish
- [x] **Fit the Workers Free plan**: precomputed Wordsmith puzzle pool, capped publishing runs, no word-list parsing on requests
- [x] **Home page**: one card per game with today's status
- [x] **Guesswork UI**: board, on-screen keyboard, share result (playable practice puzzle at `/word-guess`)
- [x] **Guesswork wiring**: today's puzzle and saved progress through the API, replacing the practice puzzle
- [x] **Wordsmith UI**: letters, word entry, found words, milestone progress
  - [x] Wiring: today's puzzle at `/anagram`, puzzles by date at `/anagram/:date`, progress saved through the API and kept offline
- [ ] **Stats**: per-player stats and streaks, post-game stats, global puzzle stats
  - [x] Read models and API: `GET /api/v1/me/stats`, `GET /api/v1/games/:game/puzzles/:date/stats`, stats service for loaders
  - [x] Stats page
  - [x] Post-game stats on the game pages (how everyone did)
- [x] **Recent puzzles**: list of the last 7 days per game, locked archive teaser
- [x] **Security hardening**
  - [x] Time zone clamp and `__Host-dailies_tz`, home page follows the browser's date, CI token scoped to its steps, actions pinned (Dependabot), LF word lists
  - [x] Player identity: read-only GETs, players stored on first save, `__Host-dailies_player` with migration

### Milestone 2: after launch

- [x] **First number game: Target** (rules in §1.2)
  - [x] Shared game-rules contract refactor first, so adding a game is a folder plus a catalog entry
    - [x] The contract (`GameRules` in `games/game-rules.ts`), one rules object per game, listed in `games/rules.ts`; server adapters, Plays, Stats and the daily puzzle kit built on it
    - [x] Generator makers per game on the contract
    - [x] Shared physical-keyboard hook and `GameButton` for in-game buttons
  - [x] Rules (`games/target`): steps, tries, solved/revealed, outcome, par milestone, share text
  - [x] Solver, puzzle pool, generator and validator (`generator/target`), CI check of the pool
  - [x] Server adapter, stats and catalog entry; publishing picks Target puzzles
  - [x] UI (`app/games/target`), routes `/target` and `/target/:date`, How to play
- [x] Target: remove Reveal a solution (user request)
- [x] Target: remove banking (user request)
- [ ] Target: bring back Reveal a solution as a later feature (user request). The solution no longer reaches the browser, so a reveal must fetch it from the server once the player gives up (and record the give-up first, so it can't be used to peek and then solve).
- [x] **Second number game: Strikeout** (rules in §1.2)
  - [x] Rules (`games/sum-strike`): move log, grid state, mistakes and three lives, restart, row and column completion, solved, outcome, share text
  - [x] Uniqueness solver, puzzle pool, generator and validator (`generator/sum-strike`), CI check of the pool
  - [x] Server adapter, stats, catalog entry; publishing picks Strikeout puzzles
  - [x] UI (`app/games/sum-strike`): grid with tap to strike and long-press or a mode toggle to circle, row/column targets with completion state, routes, How to play
- [x] Strikeout: row targets on the left of the grid and column targets above it (user request from play-testing)
- [ ] **Third number game: Sudoku** (rules in §1.2)
  - [x] Rules (`games/sudoku`): move log, notes, clash detection, solved, outcome, share text
  - [ ] Human-technique solver and grader (`generator/sudoku`)
  - [ ] Puzzle pool, maker (with the date passed to makers), validator and CI check of the pool
  - [ ] Registration, server and stats (solve rate per difficulty)
  - [ ] UI (`app/games/sudoku`): grid, number pad, notes mode, undo, clash highlighting, How to play
- [ ] Accounts (claim anonymous player, sync across devices)
- [ ] **Friends** (needs Accounts; design in §1.5 "Friends")
  - [ ] Friend codes: a unique 5-character code per account
  - [ ] Add friends by code (request and accept), with code lookups rate-limited
  - [ ] See friends' results for the day's puzzle in each game, after finishing it
  - [ ] Later, as growth tactics: friend leaderboards, invite links and share prompts
- [ ] Archive unlock via one-time payment (Entitlements context)
- [ ] Per-puzzle stats projection (aggregate updated on save) before traffic grows: puzzle stats are worked out from every play of the puzzle on each recount (about 4.4 ms of CPU for 5,000 plays, and one D1 row read per play), which the 10-second recount limit keeps in check for now
- [ ] PR preview deployments
- [ ] iOS and Android apps on the v1 API
- [ ] Abuse protection on writes (rate limiting)

---

## Part 3: Open questions

1. ~~**Game names.**~~ Guesswork, Wordsmith, Target and Strikeout are fine for now (decided by the user, 2026-12-30).
2. **Accepting obscure words in Wordsmith.** At launch only curated common words count. Should valid-but-obscure words be accepted as "bonus words" that don't count toward milestones?
3. **Answers in the client.** At launch the puzzle definition (including the Guesswork answer) is sent to the browser, so the game works offline and feels instant. A determined player could peek. Fine for now, or should Guesswork check guesses on the server?
4. ~~**Which number game first?**~~ Target (decided 2026-12-29).
5. ~~**Strikeout mistakes.**~~ Decided 2026-12-29: three lives, and a wrong strike is a mistake; once out of lives, the player can restart the puzzle with lives reset. Time to solve is not recorded for Strikeout (decided by the user, 2026-12-30).
6. ~~**Sudoku timing.**~~ Decided 2026-12-30: no time to solve is recorded or shown.
7. ~~**Friends: mutual or follow?**~~ Mutual (decided 2026-12-29): a friend request the other player accepts.

---

## Decisions log

| Date | Decision |
|---|---|
| 2026-12-28 | Stack mirrors `hiking`: React Router v8 on Cloudflare Workers, D1, Tailwind v4, oxlint/oxfmt, Vitest, Playwright. Single package, no monorepo. |
| 2026-12-28 | Anonymous player identity via HttpOnly cookie; accounts later claim players. |
| 2026-12-28 | Bounded contexts (Puzzle Catalog, Players, Plays, Access, Stats) own their tables, no cross-context foreign keys. Stats are read models over Plays. |
| 2026-12-28 | Puzzles are generated deterministically, validated, then published by a daily Cron Trigger 14 days ahead. |
| 2026-12-28 | Daily puzzle follows the player's local date. |
| 2026-12-28 | Production is a single Worker, `dailies`, with one D1 database (`dailies`, binding `DB`). PR previews are deferred to milestone 2. |
| 2026-12-28 | Wordsmith has no required centre letter (differs from similar games); letters may repeat within a word. |
| 2026-12-28 | Wordsmith milestone thresholds are `ceil(percent × maxScore / 100)` points, so a milestone is never reached below its share and "Every word" needs exactly the max score. Milestone ids are kebab-case (`getting-going`, `wordy`, ...). |
| 2026-12-28 | Wordsmith UI shows the seven letters as two staggered rows of tiles (four over three), not a honeycomb. Typing any letter is allowed so the rules can explain "Uses a letter that isn't in the puzzle". (The practice puzzle that `/anagram` played before daily puzzles were wired up has been removed.) |
| 2026-12-28 | Wordsmith progress snapshots are re-checked word by word in the order found; the server stores the normalised (trimmed, lowercase) words and rejects malformed snapshots, unknown words and duplicates. |
| 2026-12-28 | Word lists are built reproducibly (`pnpm words:build`) from SCOWL, 12dicts and ENABLE, minus the LDNOOBW blocklist and a curated `excluded.txt`. Guesswork answers are 12dicts frequency-ranked lemmas (no plurals/past tenses); the Wordsmith dictionary is SCOWL size 35 in US and British spellings. See `data/words/README.md`. |
| 2026-12-28 | Puzzle seeds are `<game>:<date>` (FNV-1a hash into mulberry32). Wordsmith tries letter sets in seeded random order and keeps the first unused one with 20–80 words and a max score of 50–400. A puzzle is validated against all earlier puzzles of its game, so answers and letter sets never repeat. |
| 2026-12-28 | Repo code uses extensionless relative imports (bundler style). Node-run scripts register `generator/node/resolve-extensionless-imports.ts` so Node's built-in TypeScript support can run them without a build step. |
| 2026-12-28 | The player's local date comes from a `dailies_tz` cookie (their IANA time zone, set by an inline script in the page head); without it the server uses UTC, and it never serves a date later than today in UTC+14. The player identity cookie is `dailies_player` (HttpOnly, Secure, SameSite=Lax, 400 days), reissued with `last_seen_at` at most once a day. |
| 2026-12-28 | Puzzle API: a future or unpublished puzzle is `404 { "error": "not_available" }`; a published archive puzzle outside the free window is `403 { "error": "locked" }`. Access is a pure policy taking the player's entitlements, so an Entitlements context can open the archive later without changing callers. |
| 2026-12-28 | Each game's `puzzle.ts` exports `parsePuzzle`, the shape check the Puzzle Catalog runs before publishing. Full validation (word lists, repeats) stays in the generator. |
| 2026-12-28 | Saving a play (`PUT .../play` with `{ progress, localDate }`): `localDate` must be today somewhere on Earth and decides access. The snapshot is replayed through the game's rules (`422 invalid_progress` if it fails). Guesswork progress must extend the saved guesses (`409 progress_rewound` otherwise, with the saved play in the body). Wordsmith found words are a set, so a Wordsmith save is merged into the saved words on the server and is never refused as rewinding (the server merges every save for games whose shared rules have `mergeProgress`). Saves are conditional on the stored progress, so a concurrent save gets `409 conflict` instead of overwriting. `on_the_day` becomes 1 the first time the play counts toward the streak while `localDate` equals the puzzle date, and never goes back to 0 (the update keeps `MAX(on_the_day, ?)`, so a save that read the play earlier can't clear it). |
| 2026-12-28 | Each game plugs into the server through `server/game-adapters.ts` (parse definition, validate progress, progress extension, finished, outcome, streak), so contexts never branch on the game. Guesswork's valid-guess list is bundled into the Worker with a Vite `?raw` import. |
| 2026-12-28 | (Superseded on 2026-12-29.) Guesswork palette: blue = correct, orange = present, slate = absent (colour-blind friendly, distinct from other games in the genre). Share squares match: 🟦 🟧 ⬛. Tiles and keys also carry text labels, so state never relies on colour alone. |
| 2026-12-28 | Game pages: `/<game>` is today's puzzle for the player's local date, `/<game>/:date` a puzzle by date, headed "Wordsmith #3 · 30 Dec". Each route is a loader (`loadDailyPuzzle(request, date, rules)` in `app/play/daily-puzzle.server.ts`, which parses the puzzle and the saved progress with the game's rules and hands the page typed data), a `DailyPuzzle` page and a `PuzzleUnavailable` error boundary. A locked puzzle is a 403 "Archive coming soon" page; a future or unpublished one a 404 "isn't out yet" page; a malformed date the site's 404; anything else (a broken stored puzzle, D1 failure) reaches the site's error page. `server/open-puzzle.ts` decides access for typed input; the API and the loader validate their own params first. Today's page reloads its data when the browser's date isn't the page's: once hydrated (a first visit, with no time zone cookie, shows today in UTC) and when the player comes back to the tab or the browser comes back online (left open overnight); never while offline, and at most once per date. A shared `clientLoader` turns a failure to reach the server (fetch's TypeError) into an `unreachable` puzzle (503), shown with a Try again button (logging the original error in development); every other error reaches the site's error page. |
| 2026-12-28 | Client progress saving (`app/play/`): `localStorage` holds only progress the server hasn't confirmed: per puzzle, a queue with the latest progress made on each local date, sent in the order it was made and removed once the server settles it (once storage fails, for example when full, memory stands in for the rest of the page). Each entry carries the player's local date when they made it (sent as `localDate`, so a retry after midnight or an offline flush the next day still counts on the day while that date is still today somewhere). A move after midnight doesn't re-date pending progress from the day before: that is sent first, with its own date. Saves are one request at a time with the latest progress; network errors, 5xx and `409 conflict` are retried with backoff (2 s doubling to 60 s) and on `online`. Progress is dropped only when the server will never take it (`422`, `403 locked`, or `409 progress_rewound`); other refusals (`404` not out, `400`) keep it for the next visit. When a save comes back with different progress (merged, or the saved play on `progress_rewound`) and nothing newer is pending, the page shows the server's. On load the page shows the browser's unsent progress if it extends the server's, otherwise the server's, and sends it either way. Opening a game also sends that game's unsent progress for other dates as it was stored. Each game's shared rules live in `games/<game>/progress-rules.ts` (`startProgress`, `parsePuzzle`, `parseStoredProgress`, `extendsProgress`, and `mergeProgress` for Wordsmith), used by the server's `GameRules` and the browser; two offline tabs merge Wordsmith words in storage rather than overwrite. Game components are controlled (progress in, `onProgress` out), so a page can replace progress without remounting the game. |
| 2026-12-28 | End-to-end tests run on the local D1 database (migrated and published first) and read the puzzles they play from the API. The archive (403) page is covered by Worker tests only. |
| 2026-12-28 | Until the Guesswork UI is wired to the API, `/word-guess` serves a fixed practice puzzle (any five letters accepted), labelled "Practice". (Superseded: `/word-guess` now plays the daily puzzle.) |
| 2026-12-28 | Stats read Plays only through the Plays service (`listByPlayer`, `listByPuzzle`, returning play summaries without progress) and each game's stats live in a module registered in `server/stats/game-stats.ts`. A streak is a run of consecutive puzzle dates whose play has `on_the_day`; it stays current while today's puzzle is unplayed and yesterday's counted (the player's local today). The Guesswork win streak counts on-the-day wins and ends as soon as today's puzzle is finished without a win. Win % and solve rate are out of finished plays. Wordsmith milestone counts are cumulative: a puzzle whose best milestone is "Wordy" also counts for every milestone below it. Puzzle "completions" are plays that count toward the streak whenever they were played (Guesswork finished, Wordsmith at "Getting going"). |
| 2026-12-28 | Puzzle stats check access on every request (same rules as the puzzle endpoint), then reuse stats worked out in the last 60 s from the Cache API, keyed by puzzle ID; responses carry `Cache-Control: private, max-age=60`. React Router loaders call `services.stats` directly (no edge cache). |
| 2026-12-28 | The home page and `GET /api/v1/games` share one read model, `server/today/` (each game's puzzle for the player's today, their play of it and their current streak), composed from the Puzzle Catalog, Access, Plays and Stats services. Pages never branch on the game: each game's UI module in `app/games/<game>/ui.tsx` provides its theme and describes a play ("3 of 6 guesses"), collected in `app/games/index.ts`. A play with no moves yet shows as not started; a Wordsmith play is "Done" only when every word is found (`foundEveryWord`). Per-player pages send `Cache-Control: private, no-store`. End-to-end tests migrate and publish puzzles to the local D1 database before starting `vite preview`. |
| 2026-12-28 | Player and puzzle stats are unions discriminated by `game` (`PlayerGameStatsOf<G>`, `PuzzleStatsOf<G>`), and each game's stats module is a typed `GameStats<PlayerStats, PuzzleStats>`. Puzzle stats carry percentages (`solveRate`, `guessDistributionShare`, `shareReachingMilestone`) so clients do no arithmetic. The stats page renders each game's own stats with `gameUis[game].PlayerStatsDetail`; a player who hasn't played anything sees one "No stats yet" panel. Charts are plain HTML/CSS bars in each game's colours. Milestone charts show `SCORING_MILESTONES` ("Warming up" is left out, because every play reaches it). |
| 2026-12-28 | A play with no moves (no guesses, no words) is never saved: each game's `hasStarted` rule is part of its server rules, and the first save of a play is refused with `422 no_moves` until it has a move (a stored play can't go back to empty, since progress only moves forward). So every stored play has started, and readers never filter. The puzzle-stats edge cache key is versioned (`/puzzle-stats-cache/v2/<id>`), so entries in an older shape are never served after a deploy. End-to-end tests prepare the local D1 database in Playwright's `globalSetup`, so a reused server on the test port gets it too. |
| 2026-12-28 | The publishing Cron Trigger runs hourly (`0 * * * *`), not daily: a fresh deploy gets puzzles within the hour and a failed run is retried soon. Each run publishes only the missing days from yesterday (UTC) to +14 (yesterday in UTC is still today west of UTC, so a first run after midnight UTC must still publish it), never before a game's first puzzle day, each validated against every earlier puzzle of its game. A full top-up (15 days × 2 games) costs about 40 ms of CPU (mostly indexing the Wordsmith dictionary, done only when something is missing), so there is no per-run cap. Local dev publishes through the same scheduled handler (`pnpm puzzles:publish:local`), replacing the earlier seed script. |
| 2026-12-28 | Puzzle seeds are HMAC-SHA256(`PUZZLE_SEED_SECRET`, `<game>:<date>`), replacing the plain `<game>:<date>` seed before any puzzle was published. Mixing the secret into the FNV-1a input would not be enough: FNV collapses any prefix into a 32-bit state that can be brute-forced from one published answer. The HMAC output is hashed into mulberry32 as before. Generation is async (WebCrypto) and needs the secret; validation needs no secret. Publishing fails without the secret rather than fall back to an unsalted seed. |
| 2026-12-28 | Publishing structure: one pure makers registry (`createPuzzleMakers(wordLists)`: generate from a seed, validate), one secret holder (`createPuzzleSeeder(secret)`, built at the edge by the Worker handler and the CLI), and `generateSchedule`, which generates and validates each date against every earlier puzzle and returns a result per date. Publishing generates each game's missing dates and publishes the valid ones with the Puzzle Catalog's `publish`, a single all-or-nothing D1 batch: if an overlapping run published any of them first, the batch fails and the next hourly run retries with an up-to-date list of earlier puzzles, so answers and letter sets can't repeat. One game failing never stops the other. The cron handler logs every outcome and throws if the secret is missing or any puzzle was skipped, so failed runs show as failed in Cloudflare's cron history. Saved progress is re-read with the puzzle's own rules but not the word lists, and moves already saved stay valid for later saves, so a word-list rebuild can't break plays in progress. |
| 2026-12-28 | Guesswork pages use the daily puzzle kit like Wordsmith (`/word-guess` and `/word-guess/:date`, `GuessworkGame` controlled). Guesses can't be merged, so on `409 progress_rewound` the page shows the saved play. The browser checks guesses against the valid-guess list, loaded with a dynamic `import()` of `data/words/word-guess-guesses.txt?raw`: its own hashed chunk (68 kB, 29 kB gzipped), fetched once the page is up and never part of other pages' JavaScript. It loads only while the puzzle is unfinished. The board renders and takes typing straight away; pressing Enter before the list arrives says it's loading (or, if it failed, retries the load, as coming back online does). Offline, two tabs share the browser's unsent progress: for games whose moves can't merge, a move that doesn't carry on from the other tab's unsent progress gives way to it, so the progress made first wins offline as it does on the server. |
| 2026-12-28 | Recent puzzles is a section at the bottom of the home page (not a route per game), served by the same `server/today/` read model as today's cards: per game, one read of the published puzzles in Access's `freeWindow(today)` (`listPublished`, with their stored numbers) and one read of the player's plays, matched by date. Today's puzzle is the newest entry. Rows link to `/<game>/<date>`, then "Older puzzles: archive coming soon". Days without a published puzzle are left out. |
| 2026-12-28 | Runs on Workers Free (the Questionable Focus account stays on it): 10 ms of CPU per request and per Cron Trigger run, and D1's 5M rows read and 100k rows written a day, which are account-wide and shared with the other Questionable Focus projects. So the Worker never indexes the Wordsmith dictionary: Wordsmith puzzles come from a precomputed pool of every playable letter set with its exact words (1,919 puzzles, about 5 years), built by `pnpm puzzles:build-pool` and checked against the dictionary in CI, and Wordsmith generation (`anagram@2`) is a seeded pick from the unused pool entries, as Guesswork's is from the unused answers (`word-guess@1`, unchanged). The pool is public; only which entry is picked for a date is secret, since the pick is still seeded with HMAC-SHA256(`PUZZLE_SEED_SECRET`, `<game>:<date>`). The pool ships as a small letter-set index plus 128-puzzle shards, each its own lazily imported module, so a run compiles about 60 KB of it instead of 650 KB. Runtime validation is shape, not used before, and exactly the pool's puzzle. Each run publishes at most 2 puzzles per game (earliest first), which replaces the earlier "no per-run cap": day to day one a day is due, an empty window fills in 8 hourly runs, and `pnpm puzzles:publish:local` runs the handler that many times. The Puzzle Catalog stores each puzzle's repeat key (the Guesswork answer, the Wordsmith letters joined), computed by the game's rules when publishing, in `puzzles.repeat_key` with a unique `(game, repeat_key)` index: "never repeats" is a database rule (a repeat is refused as `repeats_earlier_puzzle`), and publishing reads used keys from the index alone instead of parsing definitions. Migration 0002 rebuilds `puzzles` with `repeat_key TEXT NOT NULL`, filled in from each definition, because SQLite can't add a NOT NULL column to a table with rows and a unique index lets NULLs repeat. A puzzle whose key can't be worked out fails the migration, and older code that inserts without a key (after a failed deploy or a rollback) is refused instead of creating a repeat. Guesswork guesses are checked by binary search over the bundled list's text instead of building an 11k-word Set on a request. Puzzles #1–#16 (`anagram@1`, from 2026-12-28) stay as published; their letter sets and answers are never picked again. |
| 2026-12-29 | The first number game is **Target**: reach a target (101–999) by combining six numbers with + − × ÷, positive whole-number results only, each number used once. Unlimited tries with no time limit, a par milestone (fewest numbers needed), and a "reveal a solution" option that finishes the puzzle unsolved. Puzzles come from a pre-built, CI-checked pool so publishing fits the Workers Free CPU limit. |
| 2026-12-29 | Target steps name numbers by id (0–5 the starting numbers, then each step's result in order), not by value, so "numbers used" is never ambiguous with equal numbers. A banked try must be strictly closer than the closest so far. Share text is "revealed" whenever revealed and "closest N away" only for an unfinished play with a bank. Operators are stored as ASCII `+ - * /`. The rules have no `progress-rules.ts` yet: Target isn't a `GameSlug` until the shared game-rules refactor adds it to the catalog. |
| 2026-12-29 | Target progress is capped so the server can re-check it within the Workers Free CPU limit: at most 50 tries (once 49 are banked, only a solve is recorded) and 5 steps a try, and starting numbers are at most 100, so every product stays exact. Validation replays the tries in one pass, each checked against the last one before it. The outcome stores `closestAway` rather than the closest value, so it is self-contained. Nothing can be added to revealed progress: `extendsProgress` refuses new tries once `revealed` is saved, so the closest try can't improve after the solution was seen. |
| 2026-12-29 | Target's solver (`generator/target/solver.ts`) tries every subset of the six numbers, smallest first, and yields the first par solution of each target as it turns up, so one lazy search serves both "every target of a deal" and "one target". It takes a few milliseconds a deal, too close to the 10 ms limit for a publishing run, so puzzles come from a pool (`data/target/pool.txt`, `pnpm puzzles:build-target-pool`, which prints the pool's size, par mix and deal variety). The pool is built from a fixed seed: 0–4 large numbers chosen evenly, a target picked at random among those with par 3–5, and no deal of six numbers more than 3 times. Building (`generator/target/build-pool.ts`, with the solver) is offline only. The Worker side is `pool.ts`, which reads the pool by slicing each line's repeat key as written (under 1 ms cold) and parses a line strictly only when its puzzle is asked for, plus `validateTargetPuzzle`, which replays a solution and needs no solver. CI parses and re-solves every entry to prove its par and that no key repeats. When Target is wired in, the Worker imports the pool file only on a publishing run that has a Target puzzle to make, as it does Wordsmith's, and a published definition is also checked to be exactly `pool.puzzleFor(repeatKeyOf(definition))`, as Wordsmith's is. A generic `PuzzlePool<P>` (repeat keys plus `puzzleFor`) shared with Wordsmith's pool is left for the shared game-rules refactor. |
| 2026-12-29 | Target is wired in: `games/target/index.ts` (`targetRules`) in `games/rules.ts`, catalog entry with its first puzzle on 2026-12-29, the day it launches (the user's decision: the hourly run publishes yesterday to 14 days ahead, so the first run after the deploy publishes today's #1), a maker that reads `target/pool.txt` the first time it's needed and checks a definition is exactly `pool.puzzleFor(repeatKeyOf(definition))`, and stats in `server/stats/target-stats.ts`. Player stats: finished, solved, solve % of finished, average tries per solved puzzle, puzzles on par, reveals. Puzzle stats: solve rate and share on par and revealed as shares of finished plays, average tries per solve, and the best `closestAway` of anyone who tried. A cold publishing run of 2 puzzles for each of the three games spends about 3 ms on the main thread in Node (Target about 1.5 ms), well inside the 10 ms limit. |
| 2026-12-29 | Target UI: tap a number, an operator, then another number; the first number tapped is the left one, so subtraction and division read as tapped. A step that makes the target records the try straight away; any other try is recorded only with Bank result. Undo and Reset change only the try in progress, which isn't saved. Revealing asks the player to confirm first. Tiles are ordered as the rules keep the numbers still to use (unused starting numbers, then results), with the newest result outlined. On a physical keyboard, Backspace cancels a pick or else undoes a step, Enter banks and + - * / pick the operator (`usePhysicalKeyboard` takes a game's `otherKeys`, and letters are optional). The try in progress lives in `useTargetTry`, and a new step is checked with `applyStep` against the try stepped through so far (`stepThrough`, which also gives the UI and e2e each step as played). Games share `ControlButton` (themed by the game) and `FeedbackMessage` with `useFeedback` for flashed messages; Wordsmith and Guesswork use them too. Keys are ignored once the play is finished. For screen readers, the latest step is announced, and a keyboard player's focus moves to the new number when the two tiles they combined disappear. |
| 2026-12-29 | Second number game added to the roadmap: **Strikeout** (working name; the user called it "Number Sums", the name of an existing app, so it gets its own name and look). A 7×7 grid of digits 1–9 with row and column targets; strike out cells until every sum is met. There is exactly one solution, proven by a solver, and cells can be circled as notes. Progress is an append-only move log the server replays. Puzzles come from a pre-built, CI-checked pool. |
| 2026-12-29 | Strikeout mistakes (decided by the user): three lives. A wrong strike is not applied, the cell is circled as one that stays, and a life is lost. With no lives left the board locks until the player restarts, which clears the board and resets the lives. Only solving finishes the puzzle and counts toward the streak. With wrong strikes never applied, there is no restore action. Progress is the move log; the state comes from the moves after the last `restart`. |
| 2026-12-29 | Strikeout rules (`games/sum-strike/`): a cell is open, struck, circled (a note) or kept (the fixed circle a mistake leaves). Refusals: `cell_struck`, `cell_circled`, `not_circled`, `fixed_circle`, `out_of_lives`, `lives_left` (restart before every life is lost), `solved`, and `too_many_moves` past 1,000. The board is solved once every cell the solution strikes is struck, which is when every row and column meets its target, since struck cells are always right. Saved progress is replayed in one pass (1,000 moves take about 2.5 ms cold). Repeat key: the 49 digits row by row, a space, then the solution as 49 characters, 1 kept and 0 struck. There is no share text until solved. Like Target, `index.ts` and the catalog entry come with the server PR, because the rules contract needs a `GameSlug`. The board holds only the cells of the current attempt; mistakes (kept cells), lives and solving are worked out from it, and restarts are counted from the log. |
| 2026-12-29 | Strikeout's pool (`data/sum-strike/pool.txt`, `pnpm puzzles:build-sum-strike-pool`): random digits 1–9 and a random pattern of 15–21 struck cells (the v1 difficulty band), every row and column striking and keeping at least one cell, kept only when the solver proves the pattern is the grid's one solution. The solver tries, row by row, every 7-cell pattern meeting the row's target, and drops a partial grid once a column can't meet its target. It takes about 0.05 ms a grid, and about 9 in 10 random grids are unique, so the 2,200-puzzle pool builds in 0.2 s and CI rebuilds it from the seed as well as re-solving every entry. Each line is the puzzle's repeat key, so a publishing run reads the pool with a split (0.1 ms cold), and a published definition only has to be in the pool. 215 kB raw, 78 kB gzipped, imported only by publishing runs. With Strikeout added, a cold run publishing 2 puzzles for each of the four games spends about 3.7 ms on the main thread in Node. The solver is cheap enough to run in the Worker; the pool is kept for consistency with the other games and to keep publishing a pick. |
| 2026-12-29 | Every Strikeout puzzle can be solved by line-by-line deduction, without guessing (the coordinator's decision after the security review found 56 of 2,200 pool puzzles that couldn't be). The pool builder keeps a puzzle only if repeatedly settling the cells that every remaining pattern for a row or column agrees on solves it (about 0.06 ms a puzzle), and CI checks every pool puzzle. The pool was rebuilt at 2,200 puzzles. Pools now share `generator/puzzle-pool.ts` (`PuzzlePool`, `readLinePool`, `pickFromPool`, `createPoolMaker`); Target uses it too, while Wordsmith's sharded, async pool keeps its own reader. |
| 2026-12-29 | Strikeout is wired in: `sumStrikeRules` in `games/rules.ts`, a catalog entry with its first puzzle on 2026-12-29 (the hourly run publishes yesterday too, so #1 is still published if the merge lands on 30 Dec), its pool maker, and stats in `server/stats/sum-strike-stats.ts`. Player stats: solved, solve % out of started puzzles (only a solve finishes a play), mistake-free solves and average restarts. Puzzle stats: solve rate out of players, the share of solves without a mistake, and average restarts. UI: tap to strike, a Strike out/Circle toggle (no long press, which clashes with scrolling and text selection on phones), arrow keys between cells, O and X to switch mode, the lives as hearts, Restart once out of lives, and ticks on lines that meet their target. The 1,000-move cap stays: a replay plays every move on one board, keeping the mistakes and the cells still to strike as running counts, and the rules remember each replayed board with its progress, so a save or a page replays each log once. At the cap, the worst case measured is a restart-heavy log (250 rounds of three mistakes and a restart): about 2.7 ms cold for a save's rules work and about 2 ms for a page (Node, logs parsed from JSON, medians of nine cold runs); a circle-heavy log takes about 2.3 ms and 1.5 ms. The board cache is keyed by puzzle and progress, boards are read-only to callers, and the in-place step is private to replay. At the cap the page says the puzzle has reached the move limit and can't be finished today. A solve counts as mistake-free only with no mistake and no restart. |
| 2026-12-29 | Time zone hardening: the time zone cookie must look like an IANA zone name (Intl also accepts raw offsets such as `-23:59`, which reach a day beyond UTC−12 and opened a locked puzzle), and the player's today is clamped between the earliest and latest dates on Earth. The cookie is now `__Host-dailies_tz`. Until the browser has set it, the server reads the old `dailies_tz` (the clamp bounds anything it says), so pages don't fall back to UTC for a load after deploy; the inline script expires the old cookie. The old name, its read fallback and its expiry live in `server/players/legacy-cookies.ts`: remove them after 2028-02-03, when the last old cookie (400 days after a 2026-12-30 deploy) has expired; move that date on if the deploy is later. The home page does that reload too, with the hook today's game pages use (`app/hooks/useTodayInThisBrowser.ts`; the browser's date is `app/dates/today-in-this-browser.ts`). CI gives `CLOUDFLARE_API_TOKEN` only to the steps that use it, every action is pinned to a commit SHA (Dependabot updates the pins), and `.gitattributes` keeps the word lists and the Target puzzle pool LF. |
| 2026-12-29 | Guesswork palette changed at the user's request: green = correct, yellow = present, light slate grey = absent, replacing blue/orange. The three also differ in brightness (dark green, bright yellow, mid grey), so colour-blind players and greyscale screens can tell them apart by brightness as well as by the per-tile and per-key text labels. Text meets WCAG AA: white on green, dark text on yellow and grey; yellow tiles have a darker border so their edges reach 3:1 against the white page. Share squares match: 🟩 🟨 ⬛. |
| 2026-12-29 | Each game page has a "?" How to play button opening a native modal `<dialog>` (focus moves in and back, Escape and a Close button, and keys pressed in it never reach the game). The rules come from each game's UI module (`GameUi.HowToPlay`), so pages don't branch on the game. It opens by itself on the first visit to each game, remembered in `localStorage` (`app/play/seen-how-to-play.ts`); end-to-end tests start with it marked as seen, except its own tests. Both games share one physical-keyboard rule (`keyBelongsToFocusedControl`): any key typed in a form field, and Enter or Space on a focused button or link, belong to that control; letters and Backspace reach the game even from a focused button. Buttons a pointer user presses mid-game (Guesswork keys, Wordsmith tiles and controls, Share, the found-words toggle and the "?" button) keep focus off with `keepFocusOffOnPointerDown`, so a physical Enter afterwards submits instead of pressing the button again; keyboard users still Tab to them and get focus back on the "?" button when How to play closes. |
| 2026-12-29 | Player identity: page loaders and API GETs never write to D1. Any request without a valid identity cookie (a well-formed ULID in `__Host-dailies_player`, Secure, Path=/, no Domain) is given one, with no database write, so a visitor keeps the same identity from their first page load. The player row is created on the first save (an insert-or-ignore keyed by that ID, before the play is written), so concurrent first saves from several tabs or flushed dates all land on one player. Every save reissues the cookie, so it never runs out while the player plays; `last_seen_at` moves at most once a day, on save. Identity lives in the Players context (`server/players/player-identity.ts`). The old `dailies_player` cookie is still read (`server/players/legacy-cookies.ts`), but only when it names a player who started a play before the cutover (`PLAYER_COOKIE_CUTOVER`, 2026-12-29T19:30:00Z; the Plays service's `hasPlayedBefore`, one indexed query on `started_at`, which never changes, only on this path). Before the cutover every cookieless visit (crawlers, link previews) stored a player, and since it anyone can store a player and play under an ID of their choosing, so an unprefixed cookie planted from another subdomain could name either; any other ID in it is ignored and the visitor gets a fresh identity instead. A play started before the cutover can't be made now, so the set of honoured IDs only shrinks: in production it is exactly the one real player. That player is reissued under the new name, and wins over a `__Host-` cookie that names nobody stored. The old cookie is expired whenever it's sent, so a browser is looked up by it at most once. Remove `legacy-cookies.ts` (and the old `dailies_tz` fallback in it) after 2028-02-03, when the last old cookie (400 days) has expired, and with it the repository's `isStored`, the Plays service's `hasPlayedBefore` (and Players' dependency on it) and the `createPlayerIdentity` factory: `identify` becomes a plain, synchronous function. A rollback to before this change would lose identities created since. |
| 2026-12-29 | Every game implements one contract, `GameRules<Puzzle, Progress, Outcome, MoveDeps>` (`games/game-rules.ts`): `parsePuzzle`, `repeatKeyOf`, `startProgress`, `hasStarted`, `validateProgress` (new progress; saved moves stay valid), `parseStoredProgress`, `extendsProgress`, optional `mergeProgress`, `outcomeOf`, `parseOutcome`, `isFinished(outcome)` and `countsTowardStreak(outcome)`. Every read of untrusted or stored data returns the value or undefined. `MoveDeps` is what checking new moves needs from outside the pure rules: Guesswork's valid-guess list (bundled into the Worker, passed in by `server/game-adapters.ts`); Wordsmith needs nothing (`void`). Each `games/<game>/index.ts` exports its rules and `games/rules.ts` lists them, typed per game: `GameSlug` is its keys, and `gameRules[game]` with a generic slug gives that game's `PuzzleOf`, `ProgressOf`, `OutcomeOf` and `MoveDepsOf`, so nothing is cast or erased. `games/catalog.ts` stays metadata only (name, tagline, first date), so pages that only need names don't load every game's rules. Plays parse each stored outcome with its game's rules, so Stats (`GameStats<G, …>`, over `PlaySummaryOf<G>`) and the home page get outcomes typed per game, discriminated by `game`. A stored outcome that no longer parses is a server fault (500), like progress. Stats completions are `countsTowardStreak(outcome)` for every game. Names are standardised (`outcomeOf`, `startProgress()`, `countsTowardStreak(outcome)`, `replayProgress` for the replays that say why a snapshot was refused) and rejection codes are snake_case in every game. Wordsmith's `parsePuzzle` requires sorted letters, which every stored puzzle has, so the letters joined are its repeat key. Share text stays with each game's UI. API responses are unchanged. |
| 2026-12-29 | Puzzle makers read their data through one port, `DataFiles` (`read(path under data/)`), with two implementations: the Worker's (`server/word-lists.ts`: one `import.meta.glob` over `data/`, every file its own module, imported the first time it's read; the Wordsmith dictionary and the statically imported guess list are left out) and Node's (`generator/node/load-word-lists.ts`: reads from disk). Each `generator/<game>/maker.ts` exports `create<Game>Maker(files)`, which reads its own sources lazily (Guesswork's answers, Wordsmith's pool index and shards), so creating the makers reads nothing and a run with nothing due reads no data. `generator/puzzles.ts` lists the makers, one line per game. Repeat keys come from one helper next to the rules registry, `repeatKeyOf(game, definition)` in `games/rules.ts`. |
| 2026-12-29 | Every game's physical keyboard goes through one hook, `usePhysicalKeyboard` in `app/components/physical-keyboard.ts` (letters, Backspace, Enter, and Delete for games that take it; keys with Ctrl, Cmd or Alt and keys belonging to the focused control are left alone), next to `keyBelongsToFocusedControl`. Every button pressed mid-game is a `GameButton` (`app/components/GameButton.tsx`), which applies `keepFocusOffOnPointerDown`, so a new game's buttons can't forget it. Each game's How to play text is its `*Rules` component in `app/games/<game>/Rules.tsx`. Behaviour is unchanged: Guesswork still leaves Delete to the browser. |
| 2026-12-29 | How everyone did: the daily puzzle page shows everyone's stats for the puzzle once the progress the server has confirmed counts toward the streak (Guesswork and Target finished, Wordsmith at Getting going; no toggle), so the player's own play is in them. The panel loads once: for Wordsmith it doesn't follow later milestones (a reload does). The browser's progress rules include `outcomeOf` and `countsTowardStreak` from `GameRules`, and each game's UI module renders its stats (`PuzzleStatsDetail`); `BarChart` marks the player's bar ("· you" as well as colour); Target shows tiles only (players, solve %, average tries and on par %). The panel lives inside the per-puzzle saved-progress component, so it resets when the date changes, shows an error with Try again, and fades in after about a second so it never spoils Guesswork's last-row reveal. The stats endpoint answers `{ puzzle, stats, yourOutcome, yourPlayCounted }`: `yourOutcome` is the asking player's stored outcome (`plays.findSummary`), picked out only when `yourPlayCounted`, so the marker always matches what the stats counted. Stats are cached at the edge for 60 s (key `/puzzle-stats-cache/v3/<id>`, storing when they were worked out). When the asking player's play is newer than the cached stats, they are recounted only once the cached copy is 10 seconds old, because each recount reads every play of the puzzle and players could otherwise force one each (quadratic in players per day against the Free plan's 5M rows read a day). Requests that arrive together after that each recount, as any cache miss can (recounts aren't shared between requests: a shared promise is left hanging if the request that started it is cancelled). Until counted, the answer says `yourPlayCounted: false` with `Cache-Control: no-store`, and the panel shows "Updating…" and asks again 10 seconds after each answer, up to three asks, then shows the stats as they are (also when a repeat ask fails). A play's `updatedAt` is stamped just before its write, so plays saved up to a second before the stats were worked out count as newer than them. |
| 2026-12-29 | Game pages come from the catalog: one route module, `app/routes/game.tsx` at `/:game/:date?` (static routes such as `/stats` still take priority, and a test checks no game's slug is a static top-level path), parses the slug case-insensitively (`/Target` is Target, as with a route per game), loads with `loadDailyPuzzle(request, game, date)` through `gameRules[game]`, and renders the game's component. A path that isn't a game's slug is the site's 404, without touching the database or issuing an identity cookie. URLs, titles and headings are unchanged, and a new game needs no route files. Each game's component is its own chunk, listed in `app/games/game-components.ts`, which only `DailyPuzzle` imports: a game page loads only its own game's code (about 2.5 KB gzipped) and the home and stats pages none. `GameUi` stays the UI for pages outside the game. The chunk is loaded alongside the page's data: the route's `clientLoader` starts it with the server loader, so client navigation renders with the game ready, and on a first load the route module starts it before hydration (rather than when hydration reaches the game; it still can't start before the route module itself arrives, so the game becomes interactive a little after the rest of the page, its server-rendered HTML showing meanwhile). A chunk that fails to load while online, such as one replaced by a deploy in a tab left open, reloads the page once (a `sessionStorage` flag stops reload loops), as React Router does for route modules; offline, or after that reload, the error is passed on. |
| 2026-12-29 | Sudoku added to the roadmap (asked for by the user): classic 9×9 with a unique solution. One puzzle a day with the difficulty rotating by weekday (Mon–Tue medium, Wed–Fri hard, Sat–Sun expert), graded by a human-technique solver so every puzzle is solvable by logic. Free play (decided by the user): no lives, notes, undo, and clash highlighting from the rules rather than the solution. Progress is an append-only move log with undo as its own move, and puzzles come from one CI-checked pool with a difficulty per entry, picked by the date's difficulty. |
| 2026-12-29 | Friends added to the roadmap after Accounts (asked for by the user): every account gets a unique 5-character uppercase-letter-and-digit friend code; players add friends by code and see friends' results for the day's puzzle (outcome summaries only, after finishing it themselves, to avoid spoilers). A separate Social context with its own tables. Leaderboards, invite links and share prompts follow later as growth tactics. |
| 2026-12-29 | Friends are mutual (decided by the user): adding a friend sends a request that the other player accepts; there is no one-way follow. |
| 2026-12-29 | Target has no Reveal a solution any more (the user's request): the puzzle finishes only when solved, and only a solve counts toward the streak, like Strikeout; banking and the 50-try cap stay, with no time limit. No legacy reveal path (the coordinator's decision): production held one Target play, not revealed, on launch day. `revealed` stays in progress and outcomes, typed as the literal `false`, so stored rows keep their shape; anything else is malformed, so a save with `revealed: true` gets 422 `invalid_progress`. Since only a solve finishes a play, Target's solve % is of every play (player and puzzle), on par % is of solves, and player stats drop `finished` (it equalled `solved`), `revealed` and the puzzle's `shareRevealed`. The solution stays in the stored definition (the validator replays it) but no longer reaches the browser: every game's `GameRules` has a required `publicDefinition(puzzle)`, and both the daily puzzle loader and `GET /api/v1/games/:game/puzzles/:date` send only that (through `publicDefinitionFor(game, definition)`, so the loader never holds the solution). Everything the browser calls, and the server's reading of progress and outcomes, takes the public puzzle (`PublicPuzzleOf<G>`, `publicDefinition`'s return type; Target's is `PublicTargetPuzzle`, without `solution`). Guesswork and Wordsmith send their whole puzzle (a one-line identity, so sending the answer for offline play is an explicit choice), as Strikeout will. The e2e tests work out Target solutions with the generator's `solveTarget`. The puzzle stats cache key moved to `/puzzle-stats-cache/v4/<id>`, since Target's cached stats changed shape and `solveRate` its meaning. Reveal a solution stays on the roadmap as a later feature (the user's wish); it will have to fetch the solution from the server once the player gives up. |
| 2026-12-30 | Sudoku records no time to solve (the user's decision, answering open question 6): the outcome stays `{ solved, difficulty }`, and nothing shows how long a solve took. |
| 2026-12-30 | Sudoku rules (`games/sudoku/`): cells are numbered 0–80 row by row, and the board keeps, next to each cell's digit and notes (a bitmask), how many times each digit is in each row, column and box, so a move, the clash check and the solved check cost the same however full the grid is. Clashes are worked out from those counts, never from the solution, and a puzzle is solved when all 81 cells are filled with no clash, so the rules work on the public puzzle (`{ givens, difficulty }`) and the solution never reaches the browser. Refusals: `given`, `same_digit` (placing the digit already there changes nothing), `cell_empty` (clearing an empty cell), `cell_filled` (a note in a filled cell), `nothing_to_undo`, `solved`, and `too_many_moves` past 1,000. Every accepted place, clear or note pushes the cell's whole previous state (digit and notes) on an undo stack, and undo restores the newest one (an undo can't be undone, so there is no redo); the stack is rebuilt by replaying the log, so undo history survives a reload. A note move toggles the note. `difficultyOn(date)` reads the weekday of the date at UTC midnight and refuses a day that doesn't exist (the same read-back check as `isCalendarDate`). The move cap is **1,000, like Strikeout, not the 2,000 first planned**: a save parses and replays both the stored and the sent log in full, and a cold save at the cap (both JSON parses, `parsePuzzle`, both replays, `extendsProgress`, the outcome and the stringify calls), measured interleaved in fresh Node processes on a loaded machine, took a median of about 5 ms of CPU (4.2–8.4 ms) at 2,000 moves against about 3.8 ms (3.2–6.7 ms) at 1,000. 2,000 left too little of the 10 ms for the rest of the request, and 1,000 moves is still about twice a solve with full pencil marks (roughly 180 notes, 130 eliminations and 51 digits). Like Strikeout, `index.ts` and the catalog entry come with the server PR. |
| 2026-12-30 | Target has no banking any more (the user's decision: "the user either gets it wrong or right"). A play is solved or not yet solved; the try in progress can be undone and reset but isn't saved, and a step that makes the target solves the puzzle and saves it (the play is also saved as started at the first step: see the next row). Progress is `{ started, steps }`, with the solving try, and the outcome `{ solved, numbersUsed, par }`; tries, `closestAway`, `revealed`, `not_closer` and the 50-try cap are gone, and the par milestone stays. Production's few Target plays in the old shape (`{ tries, revealed: false }`) aren't migrated: one reader (`readProgress`) takes both shapes for new saves, stored rows and browser storage alike (so an old tab's unsent solve still saves), reading a play whose last try made the target as solved by that try and any other as started but not yet solved, which the player can still solve; `parseOutcome` reads only `solved`, `numbersUsed` and `par`, so old outcomes keep counting (a solved one with its numbers used, an unsolved one as a play not solved). New saves always use the new shape. Stored-row fixtures (`test/stored-target-plays.ts`) pin this in the Worker tests. Stats drop average tries and the closest anyone got (players, solve % and on par % stay), and the puzzle stats cache key moved to `/puzzle-stats-cache/v5/<id>`. Share text is `Target #12 🎯 · 4 numbers (par 3)`. |
| 2026-12-30 | Target records that a player started (the coordinator's decision, after review): the first step saves `{ started: true, steps: [] }`, the solve `{ started: true, steps }`, so solve % is solves out of everyone who tried (player and puzzle stats), as Strikeout's is, rather than drifting to 100%. One extra write per player per day. `hasStarted` is `started`, so "a play with no moves is never saved" still holds, and an old unsolved row reads as started. `outcomeOf` replays the steps and throws unless they make the target. Progress is made and read through the rules alone: `progressAfterStep` (solved if the steps make the target, else started) for the UI, and `progressSolvedBy` for new saves and old rows. The type is a union, `{ started: false; steps: [] } | { started: true; steps: Step[] }`, so unstarted progress with steps can't be written. Old rows are read only when well formed (every try a step list, `revealed: false`, and a last try the rules accept); anything else is unreadable, as before, so a corrupt solved row can't become an unsolved one and be overwritten. |
| 2026-12-30 | Game names (decided by the user): Guesswork, Wordsmith, Target and Strikeout are fine for now, closing open question 1. |
| 2026-12-30 | Strikeout does not record time to solve (decided by the user). |
| 2026-12-30 | Strikeout's targets move to the left and top edges of the grid (the user's request from play-testing): each row's target heads its row (`<th scope="row">`) and each column's sits in a header row above the grid (`<th scope="col">`), with an empty corner cell. Every cell and target is the same square, and a met line's tick sits in the target's corner, out of the flow, so completing a line never widens a target or moves the grid under the player's finger (an inline tick shifted it about 13 px on a 360 px phone and overflowed it). An e2e test checks the grid fits a 360 px wide phone and that a cell doesn't move when a row is completed. The targets keep their accessible names ("Row 3 target 17, 12 so far") and the cells keep one roving tab stop. |
