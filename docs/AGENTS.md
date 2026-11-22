# AGENTS.md — Read This First

> App name: **DayOne** (renamed from the working title "Purr Request", D-031). A to-do app for developers who love cats.

Every agent on this project reads this file before touching code. It explains what we're building, which doc owns which decision, and the rules everyone follows.

---

## 1. The product in one paragraph

A private to-do app for exactly **two people** (User A — he, User B — she). Each person has their own account, their own tasks and their **own theme**. Each person can see the other's tasks in **read-only** mode. The task list sits on top of a **live (animated) wallpaper that changes with the time of day**: morning, afternoon, evening and night. The look is **developer + cat**: terminals, status bars, commit messages, paws, ears, tails. **UI/UX is the top priority.** The app should feel alive, playful and very fast. The only time anyone sees a loading state is **at login**. After that, every action shows on screen instantly (optimistic UI) and syncs in the background.

## 2. Confirmed assumptions (resolved by the product owner — see `status.md` → Open Questions)

| #   | Assumption                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Two fixed accounts, created by a seed script. There is **no sign-up**.                                                                                                            |
| A2  | "Both can view their tasks in read mode" means each user **edits only their own tasks** and can **view the partner's tasks read-only**.                                           |
| A3  | Themes belong to an account (each user has a default) but either user can switch between themes.                                                                                  |
| A4  | "Optimistic loading at login only" means the **login is the only place a loader may appear**. After login there are no spinners and no skeletons, and every change is optimistic. |
| A5  | The product owner supplies the live wallpaper media. We build the engine that plays them.                                                                                         |
| A6  | Both users are in India (IST). Infrastructure is placed close to Delhi for low latency.                                                                                           |
| A7  | Users are **"User A" (Void theme)** and **"User B" (Mochi theme)** until real names are set in seed env vars. Login uses the **cat-avatar picker**.                               |
| A8  | Partner view shows **everything read-only**, including notes. The "boop" reaction is **deferred**.                                                                                |
| A9  | Wallpapers: **one shared set**, **fixed-hour slots**. Use placeholder loops until real media arrives.                                                                             |
| A10 | Mascots are **SVG + CSS/Motion first**; Lottie may replace them later (D-008).                                                                                                    |
| A11 | Hosting: **smallest paid always-on API instance**, host's default URL; app name **DayOne** (D-031).                                                                               |

## 3. Document map & read order

| Order | File                 | Owns                                                         | Who must read                |
| ----- | -------------------- | ------------------------------------------------------------ | ---------------------------- |
| 1     | `AGENTS.md`          | Roles, rules, assumptions                                    | Everyone                     |
| 2     | `requirements.md`    | **What** we build + acceptance criteria (IDs like `TASK-01`) | Everyone                     |
| 3     | `design.md`          | Look, feel, themes, motion system, copy tone                 | UI, Motion, QA               |
| 4     | `live-wallpapers.md` | Time-of-day wallpaper engine + asset spec                    | Motion, UI, DevOps           |
| 5     | `architecture.md`    | System design, data model, API contract, optimistic strategy | Backend, UI, QA              |
| 6     | `tech-stack.md`      | Libraries, tooling, hosting, budgets                         | Everyone                     |
| 7     | `conventions.md`     | Code style, git, testing, Definition of Done                 | Everyone                     |
| 8     | `status.md`          | Live progress board, decisions log, open questions           | Everyone (read + **update**) |
| —     | `focus-sessions.md`  | Focus timer: storage, state machine, totals, retention       | Backend, UI, QA (FOCUS-*)    |

If two docs conflict, the order of authority is: `requirements.md` > `architecture.md` > `design.md` > everything else. Log the conflict in `status.md` → Open Questions.

## 4. Agent roles

| Agent             | Owns                                                                                  | Primary docs                       | Must not                                                                 |
| ----------------- | ------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------ |
| **UI Agent**      | React components, layouts, theme tokens, responsive behaviour                         | design.md, requirements.md         | Invent API fields; hard-code colors                                      |
| **Motion Agent**  | Motion tokens, micro-interactions, Lottie mascots, wallpaper engine, view transitions | design.md §7–8, live-wallpapers.md | Animate layout properties (width/top/left); skip reduced-motion variants |
| **Backend Agent** | Express API, MongoDB models, auth, SSE, `packages/shared` schemas                     | architecture.md, requirements.md   | Change a shared schema without updating architecture.md in the same PR   |
| **QA Agent**      | Unit/integration/E2E tests, acceptance verification, a11y + perf audits               | requirements.md, conventions.md    | Mark a requirement done without an automated or recorded check           |
| **DevOps Agent**  | Monorepo tooling, CI, environments, deploy, CDN for wallpapers                        | tech-stack.md, architecture.md §9  | Use hosting tiers that sleep (cold starts break the login budget)        |

One agent may take several roles. Write the role in the `Owner` column of `status.md`.

## 5. Ground rules (non-negotiable)

1. **No loaders after login.** No spinners and no skeleton screens in normal use. If something seems to need one, raise it in Open Questions.
2. **Every animation has a reduced-motion fallback** (`prefers-reduced-motion`). See design.md §7.4.
3. **Server state lives only in TanStack Query.** UI state lives in Zustand. Never copy server data into Zustand.
4. **Shared contracts are law.** `packages/shared` (Zod schemas + types) is the single source of truth for API shapes.
5. **No new dependency** unless it's listed in `tech-stack.md`. If one is needed, log it in `status.md` → Decisions first.
6. **Reference requirement IDs** in branch names, commits and PRs (e.g. `feat(TASK-04): paw checkbox completion`).
7. **Update `status.md`** when you start an item (🟨), finish it (🟩) or get blocked (🟥).
8. **Do not invent requirements.** Add proposals to Open Questions and keep building what's specified.
9. **All cat characters and art are original.** No third-party or copyrighted characters.
10. **Readability beats vibes.** Text over wallpapers must meet WCAG AA contrast.

## 6. How to pick up work

1. Open `status.md` and choose a ⬜ item whose dependencies are 🟩.
2. Set it to 🟨 and put your role in Owner.
3. Read the linked requirement IDs and their acceptance criteria.
4. Build it, test it and meet the Definition of Done (`conventions.md` §8).
5. Set it to 🟩, add a one-line Changelog entry and note any decisions.
