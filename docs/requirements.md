# requirements.md

Every requirement has an **ID**, a **priority** and **acceptance criteria (AC)** written as Given / When / Then. QA verifies each AC. Agents reference IDs in commits and PRs.

**Priority:** **Must** = required for v1 · **Should** = v1 if possible · **Could** = nice to have / later.

---

## 1. Scope

**In scope (v1):** login for 2 fixed users, personal task management, read-only partner view, per-user themes, time-of-day live wallpapers, rich animations, optimistic UI, offline-tolerant sync, responsive web (desktop + mobile browser).

**Out of scope (v1):** sign-up, more than 2 users, editing the partner's tasks, push notifications, recurring tasks, native mobile apps, attachments.

## 2. Users

| User             | Description                                                                         |
| ---------------- | ----------------------------------------------------------------------------------- |
| **User A** (he)  | Developer. Display name "User A" until set. Default theme **Void** (see design.md)  |
| **User B** (she) | Developer. Display name "User B" until set. Default theme **Mochi** (see design.md) |

Theme ↔ user mapping is configuration, not code.

## 3. Glossary

| Term                         | Meaning                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| **Own tasks / "Mine"**       | Tasks owned by the logged-in user. Fully editable                                                 |
| **Partner tasks / "Theirs"** | Tasks owned by the other user. Read-only                                                          |
| **Time slot**                | `morning`, `afternoon`, `evening` or `night` (boundaries in live-wallpapers.md §2)                |
| **Optimistic**               | The UI changes immediately on user input; the network call happens afterwards; failures roll back |
| **Bootstrap payload**        | Single response holding user, partner, both task lists and server time                            |

---

## 4. Functional requirements

### 4.1 Authentication — `AUTH`

**AUTH-01 · Login · Must**
_As a user, I want to log in quickly so I can get to my tasks._

- **AC1** Given the login screen, when I pick my account (see design.md §6.1) and enter the correct password and submit, then I land on **My Tasks** in **my theme**, with the task list visible within **1.0 s p95** on 4G from Delhi.
- **AC2** Given wrong credentials, when I submit, then the form shakes, shows the generic message "wrong password — the cat is judging you" and does **not** say which field was wrong.
- **AC3** Given 5 failed attempts from the same IP within 15 minutes, when I submit again, then the API returns `429` and the UI shows a friendly cooldown message with the time remaining.
- **AC4** Given anyone visits `/signup` or any register route, then they see the 404 page. No sign-up API exists.
- **AC5** The login request is **one round trip** and returns the full bootstrap payload (architecture.md §5.2). No other request is needed before the task list renders.

**AUTH-02 · Persistent session & instant reopen · Must**

- **AC1** Given I logged in within the last 30 days, when I reopen the app, then my task list renders **from the local cache with no login screen and no loader** in ≤ 500 ms. Data revalidates silently in the background.
- **AC2** Given my session has expired or been revoked, when background revalidation returns `401`, then the local cache is cleared and I am sent to login with a gentle transition. Partner/own data is not left visible.
- **AC3** The session cookie is `httpOnly`, `Secure`, `SameSite=Lax`. No token is readable from JavaScript.

**AUTH-03 · Logout · Must**

- **AC1** When I log out, then the cookie, the TanStack Query cache, the IndexedDB persisted cache and any queued mutations are cleared, and the login screen appears with the exit animation.
- **AC2** Given unsynced changes exist, when I log out, then I'm warned: "you have N unpushed changes. push before leaving?" with **Push & logout** / **Discard** / **Cancel**.

**AUTH-04 · Login is the only loading moment · Must**

- **AC1** While login is in flight, a themed loader is shown (design.md §6.1). This is the **only** loader in the app.
- **AC2** While on the login screen, the current time slot's wallpaper poster/video, the selected user's theme fonts and the main app JS chunk are **prefetched**.
- **AC3** After login, there are no spinners and no skeletons on any screen in normal use (QA verifies with E2E + manual audit).

### 4.2 Own tasks — `TASK`

**TASK-01 · Create task · Must**

- **AC1** Given the quick-add input is focused, when I type a title and press Enter, then the task appears at the top of my To-Do list **on the next frame** with the enter animation, and the input clears and stays focused.
- **AC2** The task id is generated on the client (UUIDv7). Retrying a create with the same id never creates duplicates.
- **AC3** Given the server request fails, then the task shows an "unpushed" marker and retries automatically (backoff, 3 attempts). If all retries fail, it rolls back with a toast ("couldn't push task — retry?") with a **Retry** action that restores it.
- **AC4** An empty or whitespace-only title is rejected inline with a subtle shake. Nothing is sent.
- **AC5** Inline syntax (Should): `!high` / `!zoomies` sets priority, `#tag` adds a tag, `@today` / `@tomorrow` / `@mon` sets the due date. Tokens are removed from the title and shown as chips while typing.

**TASK-02 · Task fields · Must**

| Field      | Rules                                                                               |
| ---------- | ----------------------------------------------------------------------------------- |
| `title`    | required, 1–200 chars, trimmed                                                      |
| `notes`    | optional, ≤ 5000 chars, plain text with simple markdown (bold, italic, code, links) |
| `status`   | `todo` · `doing` · `done` (default `todo`)                                          |
| `priority` | `low` · `normal` · `high` · `zoomies` (urgent) — default `normal`                   |
| `tags`     | ≤ 5, each 1–20 chars, lowercase, `[a-z0-9-]`                                        |
| `dueAt`    | optional date (date only, user local)                                               |
| `order`    | fractional index string (managed by the app)                                        |

- **AC1** The server rejects invalid payloads with `400` and a field-level error (shared Zod schema). The UI prevents invalid input before sending.

**TASK-03 · Edit task · Must**

- **AC1** Double-click the title (desktop), tap it (mobile) or press `e` on a focused task to edit inline. Enter saves, Esc cancels and restores the old value.
- **AC2** Opening a task shows a detail sheet/panel for notes, priority, tags and due date. Each change saves optimistically, debounced at 400 ms for text.
- **AC3** On failure, the field reverts to the last confirmed value with a shake and a toast.

**TASK-04 · Complete / reopen · Must**

- **AC1** Clicking the paw checkbox (or pressing `x`) marks the task done instantly. The completion animation (design.md §7.3) plays in ≤ 800 ms, then the task moves to the **Done** section.
- **AC2** Unchecking a done task returns it to To-Do at its previous position, without the celebration.
- **AC3** When the last open task is completed, the "all clear" celebration plays once (design.md §7.3).

**TASK-05 · Delete with undo · Must**

- **AC1** Delete (button, `Delete` key or swipe-left on mobile) removes the task instantly with the "paw swat" animation and shows an **Undo** toast for 5 s.
- **AC2** Undo restores the task to the same position and state.
- **AC3** Deletion is a soft delete (`deletedAt`). Soft-deleted tasks never appear in any list, including the partner view.

**TASK-06 · Reorder · Should**

- **AC1** I can drag tasks within To-Do to reorder them. Other tasks move aside with spring animation. The new order persists after reload.
- **AC2** Keyboard: `Alt+↑ / Alt+↓` moves the focused task. A screen reader announces the new position.
- **AC3** Reordering one task sends **one** request that updates only that task's `order`.

**TASK-07 · Search & filter · Should**

- **AC1** `/` focuses search. Results filter client-side as I type (≤ 50 ms per keystroke for 1,000 tasks).
- **AC2** Filter by status, priority and tag. Filters show as removable chips styled like syntax tokens.

**TASK-08 · Command palette · Should**

- **AC1** Ctrl/⌘+K opens the palette. Actions: add task, search tasks, switch Mine/Theirs, switch theme, toggle sound, toggle wallpaper motion, log out. In dev builds only: force a time slot.
- **AC2** It works fully by keyboard and is announced as a dialog.

**TASK-09 · Keyboard shortcuts · Should**

- **AC1** `n` new · `/` search · `j/k` move focus · `x` toggle done · `e` edit · `Delete` delete · `g m` Mine · `g t` Theirs · `?` shortcut sheet.
- **AC2** Shortcuts are disabled while typing in inputs, except Esc.

**TASK-10 · Due date cues · Should**

- **AC1** Tasks due today show a "today" chip. Overdue tasks show an "overdue" chip with the danger color **and** an icon (not color alone).

**TASK-11 · Checklist inside a task · Could**

- **AC1** A task can hold up to 20 checklist items, each toggled optimistically. The card shows progress (e.g. `3/5`).

### 4.3 Partner view (read-only) — `PART`

**PART-01 · View partner tasks · Must**

- **AC1** A **Theirs** tab/toggle shows the partner's To-Do and Done lists, rendered with the **partner's theme accent and mascot** inside my own app (design.md §6.4), plus a visible "read-only" badge.
- **AC2** The partner view has no edit affordances: no checkbox interaction, no drag handles, no delete, no inline edit, and no quick-add input.
- **AC3** Given someone calls a mutation endpoint for a task they don't own (bypassing the UI), the API returns `403` and nothing changes (verified by an API test).
- **AC4** Partner data loads in the bootstrap payload, so switching to Theirs is instant with no loader.

**PART-02 · Live partner updates · Should**

- **AC1** Given I'm viewing Theirs, when my partner creates, completes, edits or deletes a task, then the change appears within **3 s** without reload, with a subtle animation.
- **AC2** Given the realtime connection drops, it reconnects automatically. On reconnect, partner data is revalidated once.

**PART-03 · "Boop" reaction · Could — deferred (status.md Q6)**

- **AC1** On a partner's **done** task I can send a "boop" (paw tap), limited to one per task per user. The partner sees a small paw animation and a count on that task. This is the only write allowed on partner tasks, and it goes through its own endpoint.

### 4.4 Themes — `THEME`

**THEME-01 · Per-user theme · Must**

- **AC1** After login, the app renders in the user's saved theme with **no flash of the wrong theme**, including on hard reload.
- **AC2** Each theme defines colors, fonts, mascot, checkbox style, completion copy and sounds (design.md §4).

**THEME-02 · Switch theme · Should**

- **AC1** Switching theme from settings or the palette applies within 500 ms using a circular reveal from the click point (View Transitions API), or a crossfade where unsupported. The choice persists to the server and to other devices on the next bootstrap.

**THEME-03 · Ambient time tint · Should**

- **AC1** Each theme gets a subtle tint per time slot (design.md §4.4). Text contrast still passes AA in every theme × slot combination (visual regression matrix).

### 4.5 Live wallpapers — `WALL`

**WALL-01 · Time-of-day wallpaper · Must**

- **AC1** Given the device local time, the matching slot's wallpaper plays behind the task list on load.
- **AC2** The poster image shows instantly. The video fades in once it can play through, with no black frame.

**WALL-02 · Slot transition · Must**

- **AC1** When a slot boundary passes while the app is open, the wallpaper crossfades to the next slot over ~2 s with no flicker. The greeting text updates with it.
- **AC2** The next slot's media is preloaded ≥ 5 minutes before the boundary.
- **AC3** After the device sleeps or the tab is hidden across a boundary, the correct slot is shown within 1 s of returning.

**WALL-03 · Readability · Must**

- **AC1** All text on glass panels over any wallpaper meets WCAG AA (4.5:1 body, 3:1 large text and UI). This is checked automatically against wallpaper posters.

**WALL-04 · Performance & battery · Must**

- **AC1** The video pauses when the tab is hidden and resumes when visible.
- **AC2** With `prefers-reduced-motion: reduce`, Data Saver on, or the user setting "wallpaper motion: off", only the static poster is shown.
- **AC3** The wallpaper causes no main-thread long tasks (> 50 ms) and never delays input.

**WALL-05 · Per-theme wallpaper sets · Should**

- **AC1** A theme can define its own 4-slot set. If a slot asset is missing, the default set is used for that slot.

**WALL-06 · Failure fallback · Must**

- **AC1** If the video fails to load or play, the poster stays. If the poster fails, a themed gradient shows. No error UI appears.

### 4.6 UX & feel — `UX`

**UX-01 · No post-login loaders · Must** — see AUTH-04 AC3.

**UX-02 · Reduced motion · Must**

- **AC1** With `prefers-reduced-motion: reduce` or the in-app toggle, large motion (springs, parallax, paw swat, particles, mascot tracking) is replaced by opacity fades ≤ 150 ms. All state changes remain clearly visible.

**UX-03 · Empty states · Must**

- **AC1** Empty To-Do, empty Done, empty partner list and no search results each have their own illustration (mascot pose) and one line of dev/cat copy (design.md §9).

**UX-04 · Sync status · Must**

- **AC1** The status bar shows the sync state: `✓ synced`, `↑ N unpushed`, `⚠ offline`. Clicking it lists unpushed items with a retry option.

**UX-05 · Offline tolerance · Should**

- **AC1** Offline, I can create, edit, complete and delete my tasks. Changes queue locally (surviving reload) and push automatically when back online, in the original order.

**UX-06 · Sound · Could**

- **AC1** Soft theme sounds (complete, delete, error) are **off by default**, can be toggled and respect the system mute.

**UX-07 · Responsive · Must**

- **AC1** The layout works from 360 px to 2560 px wide (design.md §3.3). Touch targets are ≥ 44 × 44 px.
- **AC2** Mobile gestures (Should): swipe right = complete, swipe left = delete, with a rubber-band preview and threshold haptics where supported.

**UX-08 · Mascot presence · Should**

- **AC1** The theme mascot sits in the shell, reacts to events (create, complete, delete, error, all-clear) and falls asleep after 60 s idle. On desktop its eyes follow the cursor (unless reduced motion).

**UX-09 · Easter eggs · Could**

- **AC1** Typing `meow` in the palette, the Konami code and completing 10 tasks in one day each trigger a small hidden animation. Easter eggs never block interaction.

### 4.7 Focus sessions — `FOCUS`

Design and storage: `focus-sessions.md`.

**FOCUS-01 · Focus timer · Should**

- **AC1** A Timer button next to Settings opens a full-screen focus overlay with an animated flip clock.
- **AC2** I can start a **30, 50 or 120 minute** session. The clock counts down and flips each second. Only one session runs at a time.
- **AC3** While a session runs, the top-bar button shows the live countdown. Closing the overlay does not stop the session.

**FOCUS-02 · Pause, resume, stop · Should**

- **AC1** I can pause and resume a session; paused time does not count. I can stop early, and the minutes already focused still count toward today.

**FOCUS-03 · Completion celebration · Should**

- **AC1** When a session reaches 0:00, the app says "good job" with falling party paper (and the chime when sound is on), even if the overlay is closed. A session that ended while the app was closed completes silently.

**FOCUS-04 · Daily total & 7-day calendar · Should**

- **AC1** The overlay shows today's focused time and resets to 0 at midnight (IST).
- **AC2** A calendar shows the last 7 days (oldest → today), each with its total against the target, plus the 7-day total.

**FOCUS-05 · Daily target · Should**

- **AC1** I can set a daily target in hours (0.25–16 h, default 4 h). The calendar and today's progress bar measure against it.

**FOCUS-06 · 7-day retention · Must (if FOCUS ships)**

- **AC1** Only the last 7 days are kept. A day's sessions are deleted automatically once it becomes the 8th day back (MongoDB TTL index, D-032).

**FOCUS-07 · Partner sees focus read-only · Should**

- **AC1** My partner sees my live clock, today vs my target, my 7-day calendar and totals in a read-only tab with no controls, updated live over SSE.
- **AC2** While I'm focusing, my partner's view of my desk shows a chip ("focusing · 32:10 left") that opens that tab.

**FOCUS-08 · Optimistic & offline · Must (if FOCUS ships)**

- **AC1** Start, pause, resume, stop and target changes show instantly with no loader, queue offline (surviving reload) and roll back with a retry toast on failure.

---

## 5. Non-functional requirements

| ID              | Requirement        | Acceptance                                                                                       |
| --------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| **NFR-PERF-01** | Fast login         | `POST /auth/login` p95 ≤ 300 ms server time; submit → list visible ≤ 1.0 s p95 on 4G             |
| **NFR-PERF-02** | Smooth animation   | 60 fps on a mid-range Android device; animate only `transform`, `opacity` and `filter`           |
| **NFR-PERF-03** | Bundle budgets     | As in tech-stack.md §8, enforced by CI                                                           |
| **NFR-PERF-04** | Optimistic latency | UI reflects input on the next frame for all own-task mutations                                   |
| **NFR-SEC-01**  | Passwords          | argon2id; never logged; never returned                                                           |
| **NFR-SEC-02**  | Authorization      | Every mutation checks `ownerId === session.userId`. Tests cover each endpoint                    |
| **NFR-SEC-03**  | Input validation   | Every endpoint validates body/params/query with shared Zod schemas                               |
| **NFR-SEC-04**  | Headers & cookies  | helmet defaults + CSP; cookie flags per AUTH-02 AC3; login rate-limited                          |
| **NFR-A11Y-01** | WCAG 2.2 AA        | axe shows 0 serious/critical issues on every screen × theme                                      |
| **NFR-A11Y-02** | Keyboard           | Every feature is usable by keyboard; focus is always visible and themed                          |
| **NFR-A11Y-03** | Screen readers     | `aria-live` announcements for create/complete/delete/undo/sync errors                            |
| **NFR-REL-01**  | No data loss       | Acknowledged writes persist; queued offline writes survive reload; creates are idempotent        |
| **NFR-COMP-01** | Browsers           | Latest 2 versions of Chrome, Edge, Firefox and Safari (macOS + iOS), plus Android Chrome         |
| **NFR-PRIV-01** | Privacy            | No third-party analytics or trackers. No external requests at runtime other than our API and CDN |
