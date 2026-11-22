# focus-sessions.md — Focus timer: storage, events & totals

> Requirements: FOCUS-01…08 (`requirements.md` §4.7). Decision: D-032 (`status.md`).
> Code: `packages/shared/src/{constants,schemas,logic}/focus.ts` · `apps/api/src/{db/models/focusSession,services/focus.service,routes/focus}.ts` · `apps/web/src/features/focus/`.

A **Timer** button next to **Settings** opens a full-screen overlay with an animated flip clock. You pick a **30 / 50 / 120 min** session, then pause, resume or stop it. When it reaches 0:00 you get a "good job", falling party paper and a chime. Today's total resets at midnight (IST). A 7-day calendar shows each day against your **daily target**. Your partner sees all of it **read-only**: a tab in the overlay, plus a chip on your desk while you're focusing.

---

## 1. Principles

1. **Store sessions, not ticks.** A session is one document holding four timestamps. Nothing is written per second, and the clock is derived: `remaining = planned − focused`.
2. **One state machine, two runtimes.** `applyFocusAction()` in `packages/shared` is pure. The web app runs it for the optimistic update and the API runs it as the authority, so they can't drift.
3. **Totals are computed, never stored.** Daily and weekly hours are `Σ focusedMs` over sessions, so there are no counters to keep in sync or repair.
4. **Days are IST calendar days** (assumption A6). Both runtimes use `dayKeyAt(t)` (UTC+5:30) rather than the device time zone, so the client and server always agree on what "today" is.
5. **7 days, then gone.** Every document carries `expireAt`, and a MongoDB **TTL index** deletes it. There is no app-level cron to run, monitor or forget (D-032).

---

## 2. What is stored

### 2.1 Collection `focussessions`

| Field                    | Type                                                | Notes                                                                                         |
| ------------------------ | --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `_id`                    | string (UUIDv7)                                     | Generated on the client (like tasks, D-002), so start is idempotent                           |
| `ownerId`                | ObjectId → users                                    |                                                                                               |
| `day`                    | string `YYYY-MM-DD`                                 | The **IST** day the session **started**. A session crossing midnight counts for its start day |
| `presetMin`              | `30 \| 50 \| 120`                                   | Planned length                                                                                |
| `startedAt`              | Date                                                |                                                                                               |
| `pausedAt`               | Date \| null                                        | Set only while paused                                                                         |
| `pausedMs`               | number                                              | Total of all **finished** pauses                                                              |
| `endedAt`                | Date \| null                                        | Set when the session is `stopped` or `completed`                                              |
| `status`                 | `'running' \| 'paused' \| 'completed' \| 'stopped'` |                                                                                               |
| `expireAt`               | Date                                                | **TTL field**: IST midnight of `day + 7` (§5)                                                 |
| `createdAt`, `updatedAt` | Date                                                | `updatedAt` doubles as a compare-and-set guard                                                |

Indexes:

- `{ ownerId: 1, day: 1 }`: the 7-day window query
- `{ expireAt: 1 }, { expireAfterSeconds: 0 }`: retention

Example: a 50-minute session with one 5-minute pause, finished on time.

```json
{
  "_id": "019a9c1e-4f00-7a00-8b00-0000000000aa",
  "ownerId": "6740…",
  "day": "2026-11-22",
  "presetMin": 50,
  "startedAt": "2026-11-22T04:30:00.000Z",
  "pausedAt": null,
  "pausedMs": 300000,
  "endedAt": "2026-11-22T05:25:00.000Z",
  "status": "completed",
  "expireAt": "2026-11-28T18:30:00.000Z"
}
```

### 2.2 Daily target: `users.focusTargetMin`

- An integer number of minutes, from 15 to 960. The default is 240 (4 h).
- It is exposed on both `me` and `partner` in the bootstrap payload, so the partner's read-only calendar uses **their** target.
- There is one current target, applied to all 7 days. Changing it re-scores the whole week. History isn't kept, because the data only lives for 7 days anyway.

---

## 3. State machine

```
            pause                 stop / complete
 running ─────────▶ paused ─────────────────────────┐
    ▲   ◀─────────    │                             ▼
    │     resume      └── stop / complete ──▶ stopped | completed
    └──────────── stop / complete ──────────────────▲
```

| Action     | From                  | Effect                                                                                                |
| ---------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| `pause`    | running               | `pausedAt = at`                                                                                       |
| `resume`   | paused                | `pausedMs += at − pausedAt`, `pausedAt = null`                                                        |
| `stop`     | running \| paused     | Ends the session (a paused one first closes its pause) with `endedAt = at`. **Partial minutes count** |
| `complete` | running \| paused     | Same as stop, but `status = completed` and `endedAt` is capped at the natural end                     |
| (any)      | running, past its end | Always becomes `completed` at `naturalEnd = startedAt + pausedMs + planned`                           |

- **Replays are no-ops.** Pausing a paused session, or stopping a finished one, returns `200` with the current state. Offline queues and double clicks are safe.
- **Real conflicts return `409`.** For example, pausing a stopped session.
- **Only one active session per user.** Starting a new session stops the previous one at the new `startedAt`.
- **The server clamps `at`** to `[last transition, server now]`. A client clock running ahead cannot add minutes.

---

## 4. How focus hours are calculated

All of these are in `packages/shared/src/logic/focus.ts`.

```ts
planned   = presetMin × 60 000
end       = endedAt ?? pausedAt ?? now          // a paused clock is frozen at pausedAt
focusedMs = clamp(end − startedAt − pausedMs, 0, planned)
remaining = planned − focusedMs                 // what the flip clock shows

today      = dayKeyAt(now)                      // IST
window     = lastNDayKeys(today, 7)             // oldest → today
dayTotal_d = Σ focusedMs(s) for s where s.day = d
weekTotal  = Σ dayTotal_d over the window
progress_d = min(1, dayTotal_d / (focusTargetMin × 60 000))   // calendar rings, "N/7 days on target"
```

- **Lazy completion.** A running session past its natural end counts as completed (`effectiveStatus`) even if no device was open to send `complete`. `focusedMs` is capped at `planned`, so the totals are correct either way.
- **"Resets every day".** Today's total only sums sessions with `day === today`, so after IST midnight it starts at `00:00` with no job and no write. Yesterday moves left on the calendar.
- **Worked example.** Target 4 h. Sessions today: a 50-min completed session (50 m), a 30-min session stopped at 18 m (18 m), and a 120-min session still running, 40 m in (40 m). Today = **1h 48m**, which is 45% of the target.

---

## 5. Retention: the "8th day" cleanup

- `expireAt = IST midnight at the start of (day + 7)`. Equivalently, `Date.UTC(day + 7) − 5h30m`.
- At that instant, `day` stops being one of the 7 visible days and becomes the 8th day back.
- Example: the sessions for `2026-11-15` expire at `2026-11-21T18:30Z`. That is midnight starting 22 Nov in IST, when the window becomes 16–22 Nov.
- MongoDB's TTL monitor runs about every 60 s and deletes expired documents.
- During that short gap, reads still filter on `day >= window[0]`, so an expired row is never shown.
- Atlas supports TTL indexes on every tier, M0 included. The index is created by Mongoose `autoIndex` at boot. To verify it in production:

  ```js
  db.focussessions.getIndexes(); // expect { key: { expireAt: 1 }, expireAfterSeconds: 0 }
  ```

---

## 6. API

All routes require auth (`requireAuth`), are validated with the shared zod schemas, and are owner-scoped. The partner gets `403`.

| Method  | Path                  | Body                                           | Success                                       |
| ------- | --------------------- | ---------------------------------------------- | --------------------------------------------- |
| `POST`  | `/focus/sessions`     | `FocusStart { id, day, presetMin, startedAt }` | `201 FocusSession` (`200` if the id exists)   |
| `PATCH` | `/focus/sessions/:id` | `FocusAction { action, at }`                   | `200 FocusSession` · `409` invalid transition |
| `PUT`   | `/focus/target`       | `{ targetMin }`                                | `200 Me`                                      |

`day` must be within ±1 day of server-today (IST), otherwise the request gets `400`.

Bootstrap adds `focus: { mine: FocusSession[], partner: FocusSession[] }`, which covers the 7-day window, plus `focusTargetMin` on `me` and on `partner`.

## 7. Realtime events (SSE)

These events travel on the existing `/api/events` stream and are forwarded only to the partner. They are part of the `ServerEventSchema` union.

```jsonc
{ "type": "focus.session.upserted", "ownerId": "…", "session": { /* FocusSession */ } }
{ "type": "focus.target.updated",   "ownerId": "…", "targetMin": 300 }
```

- A start emits one event for the new session, plus one for each session it stopped.
- Every pause, resume, stop or complete emits the updated session.
- The client applies events with `setQueryData` and never refetches. The partner's flip clock then ticks locally from the timestamps, so there is **no per-second traffic**.

---

## 8. Optimistic UI (no spinners after login)

| Query key             | Holds                                         | Filled by                       |
| --------------------- | --------------------------------------------- | ------------------------------- |
| `['focus','mine']`    | my sessions (7-day window)                    | bootstrap, then my mutations    |
| `['focus','partner']` | partner's sessions                            | bootstrap, then SSE             |
| `['bootstrap']`       | `me.focusTargetMin`, `partner.focusTargetMin` | bootstrap, target mutation, SSE |

- **Mutations.** `mk.focusStart`, `mk.focusAction` and `mk.focusTarget` are registered with `setMutationDefaults`. They are serialized in `FOCUS_SCOPE` and persisted to IndexedDB, so they survive a reload and replay in order once the device is back online.
- `onMutate` runs the shared state machine on the cache **before** the request leaves. The clock flips immediately.
- `onSuccess` reconciles that single session with the server copy. It skips this if another change to the same session is still queued.
- `onError` rolls back only the sessions that mutation touched, then shows a toast with a **Retry** action.
- A bootstrap revalidation keeps local copies of sessions that still have pending mutations (`mergeServerFocus`).
- **Completion** is handled by `useFocusCompletion`, mounted once in the shell so it works with the overlay closed:
  - It schedules a timer for the natural end, then sends `complete` with `at = naturalEnd` (not "now").
  - If the end was within the last 60 s, it celebrates: the chime (`focusDone`, if sound is on), the "good job" toast, a mascot cheer and `partyRain()` confetti. The confetti waits until the tab is visible.
  - If the session ended long ago, for example because the app was closed, it completes silently.
- The daily rollover uses the shell's coarse clock (`useClockNow`, which updates at least every 60 s and on refocus). The 1-second tick runs only while a session is active.

## 9. Motion & accessibility

- Flip cards animate **only `transform`**: the top leaf folds `0 → −90°`, then the bottom leaf unfolds `90° → 0`. The reduced-motion variant is a 150 ms cross-fade (`.flip-reduced`).
- Colours come from theme tokens, and the partner tab is wrapped in the partner's `data-theme`.
- The clock is a `role="timer"` with a minutes-left label. Presets form a radiogroup and the tabs follow the tab pattern. The 7 calendar cells have full spoken labels, for example "Sat 21: 1h 20m focused, target met".
- The overlay is checked with axe in both themes by e2e.
