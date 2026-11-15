# 🐾 purr request

A private to-do app for two developers and their cats: per-user themes (Void / Mochi), a read-only peek at your partner's desk, time-of-day live wallpapers and an optimistic UI that only ever loads at login.

Specs live in [`docs/`](docs/). Start with `AGENTS.md`, then check `status.md` for progress. Deploying: [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Quick start

Requires **Node ≥ 22.12** (`.nvmrc` pins 22.22.2) and **pnpm 12**.

```bash
pnpm install
cp .env.example .env        # set names/passwords; leave MONGODB_URI empty for the embedded DB
pnpm seed:users             # creates (or renames/updates) the two accounts from .env
pnpm dev                    # API :4000 + web :5173 (proxies /api)
```

Open http://localhost:5173, pick your cat and log in with the password from `.env`.

- **Database:** with `MONGODB_URI` empty, the API starts an embedded MongoDB persisted to `apps/api/.data/` (no Docker needed). Stop `pnpm dev` before running `pnpm seed:users`, since they share that database. To use Docker instead: `docker compose up -d` and set `MONGODB_URI=mongodb://localhost:27017/purr`.
- **Dev tools** (`VITE_ENABLE_DEV_TOOLS=true`): force a time slot with `?slot=night` or via the command palette (Ctrl/⌘+K → "force slot").
- **Sounds:** off by default (Settings → sound). Drop samples in `apps/web/public/sounds/` (see the README there).

## Scripts

| Command                                | What                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                             | API (tsx watch) + web (Vite)                                                                             |
| `pnpm test`                            | Unit + integration tests (shared, api, web)                                                              |
| `pnpm --filter @purr/web e2e`          | Playwright against a running stack (`pnpm exec playwright install chromium` once)                        |
| `pnpm typecheck` / `pnpm lint`         | Type and lint checks                                                                                     |
| `pnpm build`                           | Production builds; the API serves `apps/web/dist` in production                                          |
| `pnpm seed:users`                      | Create/update the two accounts                                                                           |
| `pnpm --filter @purr/api argon2:bench` | Measure argon2 verify time (target 50–100 ms)                                                            |
| `pnpm wallpapers:build`                | Encode `wallpapers-src/<slot>.mp4` → WebM/MP4/posters + manifest                                         |
| `pnpm wallpapers:contrast`             | WCAG AA check of all text over every wallpaper × theme × slot (`--solve` prints the minimum glass alpha) |
| `pnpm size`                            | JS budgets: login ≤ 120 KB, app ≤ 250 KB gzip (run after `pnpm build`)                                   |

## Layout

```
apps/api         Express 5 API: auth, bootstrap, tasks, prefs, SSE; serves the web build in production
apps/web         React 19 + Vite SPA
packages/shared  Zod schemas, types, constants (the API contract)
scripts/         wallpaper build/contrast tools, bundle budgets
docs/            specs, status board, deploy guide
```
