# conventions.md

Coding standards, git workflow, testing expectations and the Definition of Done for every agent.

---

## 1. TypeScript

- `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`.
- No `any`. Use `unknown` + narrowing. `// @ts-expect-error` needs a comment explaining why.
- Types for API data come **only** from `@purr/shared` (`z.infer`). Never redeclare them.
- Validate at boundaries: API input (Zod middleware), env (`config.ts`), localStorage/IndexedDB reads, SSE messages.

## 2. Naming & files

| Thing          | Convention                                                             | Example                            |
| -------------- | ---------------------------------------------------------------------- | ---------------------------------- |
| Files          | kebab-case, except React components                                    | `use-time-slot.ts`, `TaskCard.tsx` |
| Components     | PascalCase, one per file                                               | `QuickAdd.tsx`                     |
| Hooks          | `useX`                                                                 | `useCreateTask`                    |
| Zustand stores | `xStore.ts`, hook `useXStore`                                          | `wallpaperStore.ts`                |
| CSS vars       | `--c-*` colors, `--font-*`, `--space-*`, `--radius-*`, `--shadow-*`    | `--c-accent`                       |
| Constants      | SCREAMING_SNAKE in `packages/shared/constants`                         | `MAX_TAGS`                         |
| Exports        | Named exports only (route modules may default-export for lazy loading) |                                    |

## 3. Frontend rules

- **State:** server data in TanStack Query only. UI/ephemeral state in Zustand or component state. Never mirror server data into Zustand.
- **Styling:** Tailwind utilities that reference tokens (`bg-[var(--c-glass)]`, or theme-extended names). **No hex colors in components.**
- **Motion:** import durations, easings and springs from `src/motion/tokens.ts` and variants from `src/motion/variants.ts`. Every variant ships a `reduced` version. No magic numbers.
- **No loaders after login.** No `<Spinner>` or skeleton components outside `features/auth`. (An ESLint rule restricts these imports.)
- **Accessibility:** semantic elements first (`button`, `ul/li`, `dialog`). `eslint-plugin-jsx-a11y` must pass. Decorative media gets `aria-hidden`.
- **Performance:** lazy-load the partner view, settings, command palette and the partner's mascot. Memoize list items (`React.memo` on `TaskCard`). Virtualize only if lists exceed ~300 items.
- **Assets:** fonts are self-hosted with `font-display: swap`; preload the active theme's two main weights only.

## 4. Backend rules

- Middleware order: `helmet → compression (skip /events) → json(32kb) → cookieParser → pino-http → routes → 404 → errorHandler`.
- Each route: `requireAuth` (except login and public users), then `validate(schema)`, then a thin handler that calls a service.
- Services contain the logic; routes contain no DB code.
- Every task mutation filters by `ownerId` **in the query** (not a fetch-then-check), plus a test that a partner gets `403`.
- Return lean objects mapped to the shared `Task` shape. Never return `passwordHash` or internal fields.

## 5. Git workflow

- Trunk-based: short-lived branches off `main`, merged by PR, squash merge.
- Branch names: `feat/TASK-01-quick-add`, `fix/WALL-02-crossfade-flicker`, `chore/ci-lighthouse`.
- Conventional commits with the requirement ID: `feat(TASK-04): paw checkbox completion animation`.
- PR template checklist:
  - [ ] Requirement IDs + ACs covered listed
  - [ ] Screenshots/GIF for UI changes (both themes; a night slot screenshot for anything over the wallpaper)
  - [ ] Reduced-motion behaviour verified
  - [ ] Tests added/updated
  - [ ] `status.md` updated
  - [ ] `architecture.md` updated if a contract changed

## 6. Testing expectations

| Area              | Required                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared` | Unit tests for every schema edge case + `getSlot()` for all hours. Coverage ≥ 90%                                                                             |
| API               | Integration test per endpoint: happy path, validation error, unauthenticated, **partner forbidden**. Coverage ≥ 80%                                           |
| Web hooks         | Optimistic create/update/delete: assert next-render state, rollback on error, retry, offline queue resume                                                     |
| Components        | Key interactions with RTL (quick-add, checkbox, delete + undo, partner read-only)                                                                             |
| E2E (Playwright)  | Login → add → complete → delete → undo → logout; reopen with session (no login screen); partner view read-only; slot change with mocked clock; reduced motion |
| Visual            | Screenshot matrix: 2 themes × 4 slots × (desktop, mobile) for the main screen + login                                                                         |
| A11y              | axe on every screen × theme: 0 serious/critical                                                                                                               |

Each acceptance criterion in `requirements.md` maps to at least one test or a recorded manual check. QA keeps this mapping in `status.md` → AC coverage.

## 7. Performance checks

- Lighthouse CI budgets from `tech-stack.md` §8 fail the build when exceeded.
- Use the Performance panel: no long tasks > 50 ms during complete/delete animations on 4× CPU throttle.
- Bundle analyzer report attached to PRs that add dependencies.

## 8. Definition of Done

A work item is 🟩 only when **all** of these hold:

1. Every linked acceptance criterion passes.
2. It works in **both themes** and **all four time slots** (check the night slot for contrast).
3. A reduced-motion variant exists and has been verified.
4. Keyboard and screen-reader behaviour is verified for any new interaction.
5. Tests are written and passing in CI. Lint and typecheck are clean.
6. No new spinner/skeleton after login. Performance budgets still pass.
7. Docs are updated (architecture.md for contracts, design.md for new visual patterns).
8. `status.md` is updated: status, Changelog line, and any decision logged.
