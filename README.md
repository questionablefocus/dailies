# Dailies

A collection of free daily word and number puzzles at [dailies.questionablefocus.com](https://dailies.questionablefocus.com). A new puzzle for every game, every day. No ads.

## Games

| Game | Status | How it plays |
|---|---|---|
| **Guesswork** | Planned | Find the hidden five-letter word in six guesses. Each guess shows which letters are in the right place, in the word but elsewhere, or not in the word. |
| **Wordsmith** | Planned | Seven letters. Make as many words of four or more letters as you can. Letters can be reused. No time limit; milestones show how you're doing. |

Number games are planned after launch.

## Features

Built:

- Guesswork rules (`games/word-guess/`): guess feedback with the duplicate-letter rule, guess submission and rejection, win/loss and streak qualification, keyboard state, re-validation of saved progress, and share text. Not playable yet; the UI is planned.
- Wordsmith rules (`games/anagram/`): word checks with clear rejection reasons, scoring with pangram bonus, milestones scaled to each puzzle's max score, progress validation, daily-streak qualification, letter shuffling and share text. Not playable yet; the UI is planned.

Planned:

- Home page with a card per game
- The latest 7 days of puzzles free to play; older puzzles in a paid archive later
- Progress saved automatically, with no sign-up (anonymous player); accounts later for syncing across devices
- Stats per game: daily streaks plus game-specific stats (guess distribution, words found, milestones reached), and global stats per puzzle
- Puzzles generated ahead of time and validated as solvable before they're published

## Architecture

- [React Router v8](https://reactrouter.com) app (server-rendered) on **Cloudflare Workers**, built with the Cloudflare Vite plugin
- **Cloudflare D1** for puzzles, players and plays
- A daily **Cron Trigger** keeps the next 14 days of puzzles generated, validated and published
- **Tailwind CSS v4**, **TypeScript**, **oxlint** + **oxfmt**, **Vitest** and **Playwright**
- GitHub Actions runs checks on every PR and deploys `main` to production

The code is organised by domain (see [PLAN.md](PLAN.md) §1.4–1.5):

| Folder | What's in it |
|---|---|
| `games/` | Pure game rules, shared by the UI, the server and the puzzle generator |
| `server/` | Bounded contexts: Puzzle Catalog, Access, Players, Plays, Stats, plus the `/api/v1` adapters |
| `generator/` | Puzzle generators, validators and word-list tooling |
| `app/` | React Router routes and components |
| `migrations/` | D1 migrations |

## Development

Requirements: Node 24 (see `.nvmrc`) and pnpm.

```sh
pnpm install
pnpm lint          # oxlint
pnpm format        # oxfmt (pnpm format:check in CI)
pnpm typecheck
pnpm test          # Vitest
```

## Deployment

Merges to `main` deploy to production on Cloudflare (account "Questionable Focus", custom domain `dailies.questionablefocus.com`).
