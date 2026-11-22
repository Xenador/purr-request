# architecture.md

System design, data model, API contract and the optimistic-UI strategy. **`packages/shared` is the code form of this document.** Change both together.

---

## 1. System overview

```
┌──────────────────────── Browser (React SPA) ────────────────────────┐
│  Router ─ Providers ─ Features (auth, tasks, partner, theme, wallpaper)│
│     │                                                                │
│  TanStack Query cache ⇄ IndexedDB persister (instant boot, offline   │
│     │                     mutation queue)                            │
│  Zustand (UI state)   Wallpaper engine   Motion / Lottie             │
└─────┬───────────────────────────────┬────────────────────────────────┘
      │ HTTPS, same origin /api/*      │ SSE /api/events
┌─────▼───────────────────────────────▼────────────────────────────────┐
│ Express API (Node LTS) — helmet · rate-limit · auth · zod · pino     │
│  routes: auth · bootstrap · tasks · me · events                      │
│  in-process event bus → SSE fan-out to the partner's connection      │
└─────┬────────────────────────────────────────────────────────────────┘
      │
┌─────▼──────────────┐        ┌───────────────────────────┐
│ MongoDB Atlas      │        │ CDN: wallpapers, Lottie,  │
│ (Mumbai)           │        │ fonts (hashed, immutable) │
└────────────────────┘        └───────────────────────────┘
```

Web and API are served from the **same origin** (`/api/*` rewrite on the web host). This keeps the cookie first-party and avoids CORS preflights, saving a round trip.

## 2. Monorepo structure

```
apps/web/src/
├─ app/                 # router.tsx, providers.tsx, queryClient.ts, App.tsx
├─ features/
│  ├─ auth/             # LoginScreen, CatPicker, useLogin, useLogout, session guard
│  ├─ tasks/            # TaskList, TaskCard, QuickAdd, TaskSheet, hooks (useTasks, useCreateTask…)
│  ├─ partner/          # PartnerView, usePartnerTasks, useEvents (SSE)
│  ├─ theme/            # ThemeProvider, themes.css, useTheme, ThemeSwitch
│  ├─ wallpaper/        # see live-wallpapers.md §4
│  ├─ mascot/           # Mascot.tsx, mascot state machine
│  ├─ palette/          # CommandPalette
│  └─ shell/            # TopBar, ViewRail, StatusBar, MobileTabBar
├─ components/ui/       # Button, Chip, Sheet, Toast wrappers, Kbd…
├─ motion/              # tokens.ts, variants.ts (each with `reduced`), useMotionPrefs.ts
├─ lib/                 # api.ts (fetch wrapper), ids.ts (uuidv7), order.ts (fractional index)
├─ styles/              # index.css (tailwind), tokens.css, themes/void.css, themes/mochi.css
└─ main.tsx

apps/api/src/
├─ app.ts               # express app, middleware order
├─ server.ts            # listen, graceful shutdown
├─ config.ts            # env parsing with zod
├─ db/                  # connect.ts, models/user.ts, models/task.ts
├─ middleware/          # requireAuth.ts, validate.ts, errorHandler.ts, rateLimit.ts
├─ routes/              # auth.ts, bootstrap.ts, tasks.ts, me.ts, events.ts
├─ services/            # tasks.service.ts, auth.service.ts, events.bus.ts
└─ tests/

packages/shared/src/
├─ schemas/             # user.ts, task.ts, auth.ts, bootstrap.ts, errors.ts, events.ts
├─ constants/           # timeSlots.ts, priorities.ts, limits.ts, themes.ts
└─ index.ts             # re-exports schemas + z.infer types
```

## 3. Data model (MongoDB)

### 3.1 `users`

| Field                    | Type                                                                                             | Notes                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `_id`                    | ObjectId                                                                                         |                                                           |
| `username`               | string                                                                                           | unique, lowercase                                         |
| `displayName`            | string                                                                                           | shown in UI                                               |
| `passwordHash`           | string                                                                                           | argon2id; **never** selected by default (`select: false`) |
| `themeId`                | `'void' \| 'mochi'`                                                                              |                                                           |
| `mascot`                 | `'byte' \| 'mochi'`                                                                              | defaults from theme                                       |
| `preferences`            | `{ sound: boolean, wallpaperMotion: 'auto'\|'on'\|'off', reducedMotion: 'system'\|'on'\|'off' }` |                                                           |
| `sessionVersion`         | number                                                                                           | increment to revoke all sessions                          |
| `focusTargetMin`         | number                                                                                           | daily focus target, 15–960, default 240 (FOCUS-05)        |
| `createdAt`, `updatedAt` | Date                                                                                             | timestamps                                                |

Indexes: `{ username: 1 }` unique. Exactly 2 documents, created by `pnpm seed:users`.

### 3.2 `tasks`

| Field                    | Type                                       | Notes                                                                                                                        |
| ------------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `_id`                    | string (UUIDv7)                            | **generated on the client**; time-sortable                                                                                   |
| `ownerId`                | ObjectId → users                           |                                                                                                                              |
| `title`                  | string                                     | 1–200                                                                                                                        |
| `notes`                  | string                                     | ≤ 5000, default `''`                                                                                                         |
| `status`                 | `'todo' \| 'doing' \| 'done'`              |                                                                                                                              |
| `priority`               | `'low' \| 'normal' \| 'high' \| 'zoomies'` |                                                                                                                              |
| `tags`                   | string[]                                   | ≤ 5                                                                                                                          |
| `dueAt`                  | string \| null                             | `YYYY-MM-DD` (date only, avoids timezone bugs)                                                                               |
| `order`                  | string                                     | fractional index                                                                                                             |
| `checklist`              | `{ id, text, done }[]`                     | Could (TASK-11)                                                                                                              |
| `completedAt`            | Date \| null                               |                                                                                                                              |
| `deletedAt`              | Date \| null                               | soft delete                                                                                                                  |
| `boops`                  | `{ userId, at }[]`                         | Could (PART-03). **Not in the v1 schema** (D-017): neither the Mongoose model nor `TaskSchema` has it; it's added with W-052 |
| `createdAt`, `updatedAt` | Date                                       | `updatedAt` used for last-write-wins                                                                                         |

Indexes: `{ ownerId: 1, deletedAt: 1, status: 1, order: 1 }`. A TTL or cleanup job purging `deletedAt` older than 30 days is a Could.

### 3.3 `focussessions` (FOCUS-*)

One document per focus session: `_id` (client UUIDv7), `ownerId`, `day` (IST `YYYY-MM-DD` of the start), `presetMin` (30 | 50 | 120), `startedAt`, `pausedAt`, `pausedMs`, `endedAt`, `status` (`running | paused | completed | stopped`), `expireAt`, timestamps. Indexes: `{ ownerId: 1, day: 1 }` and the **TTL index** `{ expireAt: 1 }, { expireAfterSeconds: 0 }`, which keeps only the last 7 days (D-032). Full model, formulas and retention maths: `focus-sessions.md`.

## 4. Auth & security

- **Login:** look up the user by username → `argon2.verify` → sign a JWT (`jose`, HS256) with `{ sub, sv: sessionVersion }`, expiring in `SESSION_DAYS`. Set it as cookie `purr_session` (`httpOnly; Secure; SameSite=Lax; Path=/`).
- **requireAuth:** verify the JWT, load the user (in-memory cache, 60 s TTL, keyed by id, because there are only two users) and check `sv === user.sessionVersion`. Attaches `req.user`.
- **Sliding session:** `GET /api/bootstrap` re-issues the cookie when < 7 days remain.
- **Ownership:** every task mutation runs `findOne({ _id, ownerId: req.user._id, deletedAt: null })`. If it's not found, respond `404` when the task doesn't exist and `403` when it belongs to the partner.
- **Hardening:** helmet with CSP (`default-src 'self'`; media/img from CDN origin; no inline scripts except the hashed theme-boot script, see §8), `express-rate-limit` on `/api/auth/login` (5 per 15 min per IP + username), JSON body limit 32 KB.
- **Argon2 tuning:** choose parameters so a verify takes ~50–100 ms on the production instance. Measure it, then record the values in status.md Decisions.

## 5. API contract

Base path `/api`. JSON only. All bodies and params are validated by `@purr/shared` Zod schemas.

### 5.1 Error format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "title is required",
    "details": { "title": "required" }
  }
}
```

Codes: `VALIDATION_ERROR` 400 · `UNAUTHENTICATED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `CONFLICT` 409 · `RATE_LIMITED` 429 (+ `retryAfterSec`) · `INTERNAL` 500.

### 5.2 Endpoints

| Method   | Path                  | Body                                            | Success                                                              | Notes                                                                          |
| -------- | --------------------- | ----------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POST`   | `/auth/login`         | `{ username, password }`                        | `200 Bootstrap` + Set-Cookie                                         | One round trip delivers everything (AUTH-01 AC5)                               |
| `POST`   | `/auth/logout`        | —                                               | `204`                                                                | Clears cookie                                                                  |
| `GET`    | `/auth/users`         | —                                               | `200 [{ username, displayName, themeId, mascot }]`                   | Public. Powers the cat picker. Remove if Open Question Q3 = "type username"    |
| `GET`    | `/bootstrap`          | —                                               | `200 Bootstrap`                                                      | Background revalidation on app open                                            |
| `POST`   | `/tasks`              | `TaskCreate` (includes client `id`)             | `201 Task`, or `200 Task` if the same id already exists (idempotent) |                                                                                |
| `PATCH`  | `/tasks/:id`          | `TaskPatch` (partial) + `baseUpdatedAt?`        | `200 Task`                                                           | Last-write-wins; `baseUpdatedAt` reserved for future conflict UI               |
| `DELETE` | `/tasks/:id`          | —                                               | `200 { id, deletedAt }`                                              | Soft delete                                                                    |
| `POST`   | `/tasks/:id/restore`  | —                                               | `200 Task`                                                           | Undo                                                                           |
| `POST`   | `/tasks/:id/boop`     | —                                               | `200 { boops }`                                                      | Could; only on the partner's done tasks. **Not implemented in v1** (Q6, D-017) |
| `PATCH`  | `/me/preferences`     | `{ themeId?, preferences? }`                    | `200 Me`                                                             |                                                                                |
| `POST`   | `/focus/sessions`     | `FocusStart { id, day, presetMin, startedAt }`  | `201 FocusSession`, or `200` if the id exists (idempotent)           | Stops any other active session at `startedAt` (focus-sessions.md §3)           |
| `PATCH`  | `/focus/sessions/:id` | `{ action: pause\|resume\|stop\|complete, at }` | `200 FocusSession`; `409` on an invalid transition                   | Replays are no-ops; `at` clamped to `[last transition, now]`                   |
| `PUT`    | `/focus/target`       | `{ targetMin }`                                 | `200 Me`                                                             | Emits `focus.target.updated`                                                   |
| `GET`    | `/events`             | —                                               | `text/event-stream`                                                  | SSE, see §7                                                                    |

**Reorder** is just `PATCH /tasks/:id { order }` with a new fractional key computed on the client from its neighbours.

### 5.3 Bootstrap payload

```ts
type Bootstrap = {
  me: {
    id: string;
    username: string;
    displayName: string;
    themeId: ThemeId;
    mascot: Mascot;
    preferences: Preferences;
    focusTargetMin: number;
  };
  partner: {
    id: string;
    displayName: string;
    themeId: ThemeId;
    mascot: Mascot;
    focusTargetMin: number;
  };
  tasks: { mine: Task[]; partner: Task[] }; // excludes soft-deleted
  focus: { mine: FocusSession[]; partner: FocusSession[] }; // last 7 IST days
  serverTime: string; // ISO, for clock-skew sanity
};
```

The server fetches `me`, `partner`, `mine` and `partner tasks` with `Promise.all`. Expect < 30 ms DB time at this data size.

## 6. Optimistic UI strategy (core of the UX)

### 6.1 Query keys

```ts
[
  'bootstrap',
] // me + partner profile
[('tasks', 'mine')][('tasks', 'partner')];
```

Login seeds all three keys from one Bootstrap response via `queryClient.setQueryData`, so there are no follow-up fetches.

### 6.2 Mutation pattern (every own-task mutation)

```ts
useMutation({
  mutationKey: ['tasks', 'create'],
  mutationFn: (t: TaskCreate) => api.post('/tasks', t),
  onMutate: async (t) => {
    await qc.cancelQueries({ queryKey: ['tasks', 'mine'] });
    const prev = qc.getQueryData<Task[]>(['tasks', 'mine']);
    qc.setQueryData<Task[]>(['tasks', 'mine'], (old = []) => [
      toLocalTask(t, { pending: true }),
      ...old,
    ]);
    return { prev };
  },
  onError: (_e, _t, ctx) => {
    qc.setQueryData(['tasks', 'mine'], ctx?.prev);
    toast.error(/* retry action */);
  },
  onSuccess: (serverTask) => {
    replaceById(qc, serverTask);
  }, // reconcile one entity; no list refetch
  retry: 3,
  retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
});
```

Rules:

1. **IDs are client-generated** (UUIDv7), so the optimistic entity _is_ the real entity. There's no temp-id swap and no key changes, so no React remounts or animation glitches.
2. **No list refetch after a mutation.** Reconcile only the returned entity. Refetching causes flicker and breaks animations.
3. **Pending marker:** local-only field `_pending: true` drives the `↑` indicator. It's removed on success.
4. **Rollback is surgical:** on error, restore only the affected entity (not the whole snapshot) if other mutations have happened since.
5. **Offline queue:** `networkMode: 'offlineFirst'`, with mutations persisted through `persistQueryClient` + `queryClient.setMutationDefaults(['tasks', ...], { mutationFn })` so paused mutations resume after reload (`resumePausedMutations()` on boot). Order is preserved.
6. **Delete + Undo:** the optimistic remove sends `DELETE` immediately. Undo sends `/restore` and re-inserts locally at the old index. If Undo happens before `DELETE` resolves, both requests still run in order; the final state is restored.
7. **Conflicts:** only the owner edits their own tasks, so conflicts only happen between the same user's devices. Last write wins by server receive order.

### 6.3 Instant boot (AUTH-02)

1. An inline script in `index.html` (hash-allowed in CSP) reads `localStorage.purr.theme` and `localStorage.purr.authed`, then sets `data-theme` / `data-slot` **before first paint**.
2. If `authed` is set, the router renders the app shell immediately. `PersistQueryClientProvider` restores the cache from IndexedDB (~20–50 ms), and the list renders from cache.
3. `GET /bootstrap` revalidates in the background. A `401` clears everything and routes to login (AUTH-02 AC2).
4. The persisted cache has `maxAge` 30 days and a `buster` = app version + user id.

### 6.4 Login latency (AUTH-01, NFR-PERF-01)

| Technique                                                 | Saves                       |
| --------------------------------------------------------- | --------------------------- |
| Same-origin API (no CORS preflight)                       | 1 RTT                       |
| One request returns everything (bootstrap)                | 1–3 RTTs                    |
| Prefetch the app chunk + theme fonts + mascot on cat pick | Chunk download after submit |
| Wallpaper already playing on the login screen             | Visual continuity           |
| Always-on API instance in Mumbai/Singapore + Atlas Mumbai | Cold starts, distance       |
| Parallel DB reads, lean queries, projection               | Server time                 |
| Argon2 params tuned to ~50–100 ms                         | Predictable CPU time        |
| HTTP keep-alive + brotli                                  | Transfer time               |

## 7. Realtime partner updates (PART-02)

- `GET /api/events` (authenticated) opens SSE. Headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`, `X-Accel-Buffering: no`. **No compression on this route.**
- An in-process `EventEmitter` bus: after any successful task mutation, emit `{ type: 'task.upserted' | 'task.deleted', ownerId, task | id }`. After `PATCH /me/preferences` changes `themeId`, emit `{ type: 'profile.updated', ownerId, themeId, mascot }` so the partner view re-themes live (D-016). The SSE handler forwards events whose `ownerId` is the **partner** of the connected user.
- Focus sessions emit `{ type: 'focus.session.upserted', ownerId, session }` and `{ type: 'focus.target.updated', ownerId, targetMin }` (focus-sessions.md §7). The partner's flip clock ticks locally from the session timestamps, so there's no per-second traffic.
- Event shapes are `ServerEventSchema` in `packages/shared/src/schemas/events.ts` (a discriminated union on `type`), sent as one JSON `data:` line per event and validated on the client.
- Heartbeat comment `: ping` every 25 s. The client uses the native `EventSource` (auto-reconnect). On every re-`open` it revalidates `['bootstrap']` once, which refreshes both task lists and the partner profile; there's no partner-only endpoint.
- The client applies events with `setQueryData(['tasks','partner'], …)`, so no refetch.
- **Scaling note:** single instance only. If we ever run more than one, switch the bus to MongoDB Change Streams (Atlas supports them).

## 8. Theme application

- `themes/void.css` and `themes/mochi.css` define the tokens under `[data-theme="…"]`, and the slot tints under `[data-theme="…"][data-slot="…"]`.
- `ThemeProvider` syncs `data-theme` from `me.themeId` and writes `localStorage.purr.theme`. Partner view sets `data-theme` on the **column wrapper only** (scoped tokens) for the "peeking" effect.
- Theme switch: `document.startViewTransition()` with a `clip-path: circle()` animation from the click coordinates; crossfade fallback.

## 9. Environments & deploy

| Env     | Web                                              | API                                   | DB                                  |
| ------- | ------------------------------------------------ | ------------------------------------- | ----------------------------------- |
| local   | Vite dev server, proxy `/api` → `localhost:4000` | `tsx watch`                           | Docker `mongo` or Atlas dev cluster |
| preview | PR previews on the web host                      | shared staging API                    | Atlas staging                       |
| prod    | Vercel / Cloudflare Pages                        | always-on instance (Mumbai/Singapore) | Atlas Mumbai                        |

CI order: install → typecheck → lint → unit/integration → build → E2E (against preview) → Lighthouse CI budgets → deploy.

## 10. Logging & errors

- `pino-http` with a request id. Never log bodies on `/auth/*`.
- The central `errorHandler` maps Zod/Mongoose/custom errors to the §5.1 format.
- Web: a top-level React error boundary shows the "something hissed" screen. The local cache and mutation queue are preserved.
