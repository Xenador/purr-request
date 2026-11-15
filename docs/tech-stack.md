# tech-stack.md

Stack: **MERN + TypeScript** (MongoDB, Express, React, Node.js), in a pnpm monorepo.

**Version policy:** use the latest stable major of each package when the project starts, and pin exact versions in `pnpm-lock.yaml`. For Node.js, use the **current Active LTS**. Upgrade majors only through a logged decision in `status.md`.

---

## 1. At a glance

| Layer                  | Choice                                                                                         | Why                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Language               | TypeScript (`strict: true`) everywhere                                                         | Shared types end to end                                                                |
| Monorepo               | pnpm workspaces                                                                                | Simple, fast, one lockfile                                                             |
| Frontend               | React + Vite                                                                                   | Fast dev server, small builds. An SPA is right for 2 logged-in users with no SEO needs |
| Routing                | Tiny in-house router, `apps/web/src/app/router.tsx` (replaced React Router, D-025)             | Three routes; saves ~30 KB gz on the login path                                        |
| Server state           | TanStack Query + IndexedDB persister                                                           | Built-in optimistic mutations, offline queue, instant boot from cache                  |
| UI state               | Zustand                                                                                        | Tiny, no boilerplate                                                                   |
| Styling                | Tailwind CSS v4 + CSS custom properties                                                        | Theme tokens as CSS vars, so switching theme = one attribute change                    |
| Motion                 | **Motion** (`motion` package, formerly Framer Motion)                                          | Springs, layout animations, gestures, AnimatePresence                                  |
| Character animation    | **v1: hand-built SVG + CSS/Motion** (D-008). Later: dotLottie (`@lottiefiles/dotlottie-react`) | No dependency on commissioned art; same `Mascot` API either way                        |
| Page/theme transitions | View Transitions API (native) with crossfade fallback                                          | Circular theme reveal, shared login → app morph                                        |
| Drag & drop            | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`)                                                 | Accessible, keyboard support                                                           |
| Ordering               | `fractional-indexing`                                                                          | Reorder one task without rewriting the others                                          |
| Command palette        | `cmdk`                                                                                         | Ctrl/⌘+K palette, developer-friendly                                                   |
| Toasts                 | `sonner`                                                                                       | Undo toasts, easy to theme                                                             |
| Particles              | `canvas-confetti` (custom paw shapes)                                                          | Completion bursts on a canvas, off the main layout                                     |
| Icons                  | `lucide-react` + custom SVG cat icons                                                          | Consistent stroke icons, plus our own paw/ear/tail set                                 |
| Fonts                  | `@fontsource/*` (self-hosted)                                                                  | No third-party font request at login                                                   |
| Backend                | Node.js (Active LTS) + Express 5                                                               | Native async error handling                                                            |
| DB                     | MongoDB Atlas + Mongoose                                                                       | Typed schemas, indexes                                                                 |
| Validation             | Zod (shared FE/BE); shared schemas use `zod/mini` (D-024)                                      | One schema validates on both sides; tree-shakeable for the login budget                |
| Auth                   | `argon2` (argon2id) + `jose` (JWT) in an httpOnly cookie                                       | Modern hashing, no token in JS                                                         |
| IDs                    | `uuid` (v7) generated **on the client**                                                        | Optimistic creates need no temp-id swap                                                |
| Realtime               | Server-Sent Events (native)                                                                    | One-way partner updates; no Socket.io needed                                           |
| Security               | `helmet`, `express-rate-limit`, `cors`, `cookie-parser`                                        | Standard hardening                                                                     |
| Logging                | `pino` + `pino-http`                                                                           | Fast structured logs                                                                   |

## 2. Repository layout

```
purr-request/
├─ apps/
│  ├─ web/                 # React + Vite SPA
│  └─ api/                 # Express API
├─ packages/
│  ├─ shared/              # Zod schemas, inferred types, constants (time slots, priorities)
│  └─ config/              # shared tsconfig, eslint, prettier presets
├─ docs/                   # these .md files
├─ scripts/                # seed users, wallpaper manifest generator
├─ pnpm-workspace.yaml
└─ package.json
```

## 3. Frontend packages (`apps/web`)

| Package                                                                                                                                                | Purpose                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `react`, `react-dom`                                                                                                                                   | UI                                                  |
| `vite`, `@vitejs/plugin-react`                                                                                                                         | Build/dev                                           |
| `@tanstack/react-query`, `@tanstack/react-query-persist-client`, `@tanstack/query-async-storage-persister`, `idb-keyval`                               | Server state, persistence to IndexedDB              |
| `zustand`                                                                                                                                              | UI state                                            |
| `tailwindcss` v4, `@tailwindcss/vite`                                                                                                                  | Styling                                             |
| `motion`                                                                                                                                               | Animation                                           |
| `@lottiefiles/dotlottie-react`                                                                                                                         | Mascot animations — **not installed in v1** (D-008) |
| `@dnd-kit/core`, `@dnd-kit/sortable`                                                                                                                   | Reorder                                             |
| `cmdk`                                                                                                                                                 | Command palette                                     |
| `sonner`                                                                                                                                               | Toasts                                              |
| `canvas-confetti`                                                                                                                                      | Paw-print particle bursts                           |
| `lucide-react`                                                                                                                                         | Icons                                               |
| `@fontsource/jetbrains-mono`, `@fontsource/space-grotesk`, `@fontsource/inter`, `@fontsource/fredoka`, `@fontsource/nunito`, `@fontsource/victor-mono` | Theme fonts                                         |
| `uuid`                                                                                                                                                 | Client-side UUIDv7                                  |
| `date-fns`                                                                                                                                             | Due dates and time-slot math                        |
| `@purr/shared`                                                                                                                                         | Workspace package                                   |

## 4. Backend packages (`apps/api`)

| Package                    | Purpose                                                                          |
| -------------------------- | -------------------------------------------------------------------------------- |
| `express` (v5)             | HTTP                                                                             |
| `mongoose`                 | ODM                                                                              |
| `zod` (via `@purr/shared`) | Request validation                                                               |
| `argon2`                   | Password hashing (argon2id)                                                      |
| `jose`                     | JWT sign/verify                                                                  |
| `cookie-parser`            | Cookies                                                                          |
| `helmet`                   | Security headers                                                                 |
| `cors`                     | Only needed if web and API end up on different origins (not recommended, see §7) |
| `express-rate-limit`       | Login throttling                                                                 |
| `compression`              | gzip/brotli (**off for the SSE route**)                                          |
| `pino`, `pino-http`        | Logging                                                                          |
| `tsx` (dev)                | Run TS directly in dev                                                           |

## 5. Tooling

| Tool                                                                                                | Use                                                                                                                              |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| ESLint (flat config) + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-jsx-a11y` | Lint                                                                                                                             |
| Prettier                                                                                            | Format                                                                                                                           |
| Husky + lint-staged                                                                                 | Pre-commit lint/format                                                                                                           |
| commitlint (conventional)                                                                           | Commit messages                                                                                                                  |
| GitHub Actions                                                                                      | CI: typecheck → lint → unit → build → bundle budgets (`pnpm size`) → contrast (`pnpm wallpapers:contrast`) → E2E → Lighthouse CI |
| `ffmpeg-static`, `ffprobe-static` (dev)                                                             | `pnpm wallpapers:build` encodes the loops; `pnpm wallpapers:contrast` decodes posters (D-026)                                    |

## 6. Testing

| Layer                       | Tools                                                    |
| --------------------------- | -------------------------------------------------------- |
| Unit (shared, hooks, utils) | Vitest                                                   |
| Components                  | Vitest + React Testing Library + MSW (mock API)          |
| API                         | Vitest + Supertest + `mongodb-memory-server`             |
| E2E                         | Playwright (Chromium, WebKit, Firefox + mobile viewport) |
| Accessibility               | `@axe-core/playwright`                                   |
| Visual regression           | Playwright screenshots per theme × time slot             |
| Performance                 | Lighthouse CI with budgets (see §8)                      |

## 7. Infrastructure & hosting

| Piece       | Recommendation                                                                | Notes                                                                                    |
| ----------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Database    | MongoDB Atlas, **Mumbai region (ap-south-1)**                                 | Closest to Delhi                                                                         |
| API         | Render / Railway / Fly.io, Mumbai or Singapore region, **always-on instance** | **Do not use tiers that sleep.** A cold start of several seconds breaks the login budget |
| Web         | Vercel or Cloudflare Pages                                                    | Static SPA                                                                               |
| Same-origin | Proxy `/api/*` from the web host to the API (rewrite)                         | No CORS preflights; the cookie is first-party with `SameSite=Lax`                        |
| Wallpapers  | CDN (Cloudflare R2 + CDN, or the web host's static assets)                    | `Cache-Control: public, max-age=31536000, immutable` with hashed filenames               |
| Secrets     | Host env vars                                                                 | Never commit `.env`                                                                      |

## 8. Performance budgets (enforced in CI)

| Metric                                                           | Budget                              |
| ---------------------------------------------------------------- | ----------------------------------- |
| Login screen JS (gzip)                                           | ≤ 120 KB                            |
| Full app JS after login (gzip, excluding Lottie/wallpaper media) | ≤ 250 KB                            |
| LCP, login screen, 4G                                            | ≤ 1.5 s                             |
| Login submit → task list visible (p95, Delhi, 4G)                | ≤ 1.0 s                             |
| `POST /api/auth/login` server time (p95)                         | ≤ 300 ms                            |
| INP                                                              | ≤ 100 ms                            |
| Optimistic update visible                                        | next frame (≤ 16 ms after input)    |
| Animation frame rate                                             | 60 fps on a mid-range Android phone |

## 9. Environment variables

| Var                                                       | App     | Example                              | Notes                          |
| --------------------------------------------------------- | ------- | ------------------------------------ | ------------------------------ |
| `MONGODB_URI`                                             | api     | `mongodb+srv://...`                  | Atlas connection               |
| `JWT_SECRET`                                              | api     | 64+ random bytes                     | Rotate = everyone logs out     |
| `COOKIE_NAME`                                             | api     | `purr_session`                       |                                |
| `SESSION_DAYS`                                            | api     | `30`                                 |                                |
| `WEB_ORIGIN`                                              | api     | `https://purr.example.com`           | For CORS if not same-origin    |
| `SEED_USER_A_USERNAME` / `_PASSWORD` / `_NAME` / `_THEME` | scripts |                                      | Used by `pnpm seed:users` only |
| `SEED_USER_B_USERNAME` / `_PASSWORD` / `_NAME` / `_THEME` | scripts |                                      |                                |
| `VITE_WALLPAPER_BASE_URL`                                 | web     | `https://cdn.example.com/wallpapers` |                                |
| `VITE_ENABLE_DEV_TOOLS`                                   | web     | `false`                              | Enables slot override, etc.    |

## 10. Deliberately not using

| Not using                              | Reason                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------- |
| Redux / RTK                            | TanStack Query + Zustand cover our needs with less code                   |
| Next.js / SSR                          | Two private users; SPA + cached boot is faster to interactive here        |
| GraphQL                                | Five REST endpoints don't need it                                         |
| Socket.io                              | SSE is enough for one-way partner updates                                 |
| UI kits (MUI, Chakra, shadcn defaults) | We want a unique look. Headless primitives are OK; default styling is not |
| GIF wallpapers                         | Huge files. Convert to MP4/WebM (see live-wallpapers.md)                  |
