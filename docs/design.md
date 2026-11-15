# design.md

> **Vibe in one line:** _a cozy developer desk at four different hours of the day, with two terminals and two cats._
> Keywords: **alive · cozy · nerdy · playful · crafted · instant.**

UI/UX is the top priority on this project. Treat this file as the creative brief **and** the spec. If something isn't covered here, choose the option that feels most _alive and delightful_ while staying readable, then log it in `status.md` → Decisions.

---

## 1. Design principles

1. **Alive, not busy.** Something is always gently moving (wallpaper, mascot breathing, caret blink), but only one thing _demands_ attention at a time.
2. **Instant.** The UI never waits for the server. Every action gives feedback on the next frame. Loading exists only at login, and even that should be fun.
3. **Readable first.** Glass panels make text pass contrast on every wallpaper. Vibes never cost legibility.
4. **Personality lives in details.** Cat ears popping off a card on hover, commit-message completion copy, a paw that swats deleted tasks off the table.
5. **Two people, two worlds.** Each theme is a full personality (colors, fonts, mascot, copy, sounds), not just a color swap.
6. **Respect the cat (and the user).** Reduced motion, sound off by default, no dark patterns, no nagging.

---

## 2. Visual layers (z-order)

```
z-50  Toasts · Command palette · Modals
z-40  Mascot (floating, bottom-left desktop / top-right mobile)
z-30  App shell: top bar · view rail · task column · status bar   ← glass panels
z-20  Ambient tint overlay (per theme × time slot)
z-10  Readability scrim (gradient, darker behind the task column)
z-0   Live wallpaper (video) → poster → gradient fallback
```

## 3. Layout

### 3.1 Desktop (≥ 1024 px)

```
┌──────────────────────────────────────────────────────────────────────┐
│  🐾 DayOne              good evening, {name}.             ⌘K   ◐ theme │  top bar (transparent, text on scrim)
├──────┬───────────────────────────────────────────────────────────────┤
│ ◉ Mine│        ┌────────────────────────────────────────┐            │
│ ○ Theirs       │ ~/tasks $ meow add "▌"                   │  quick-add │
│ ✓ Done │        ├────────────────────────────────────────┤            │
│      │        │ [🐾] fix flaky test     #ci  !high  today │  task card │
│ view │        │ [🐾] review PR #42      #review           │            │
│ rail │        │ [🐾] buy cat food 🐟    #life   @tomorrow │            │
│      │        └────────────────────────────────────────┘            │
│      │                     (wallpaper visible around column)          │
│ (mascot)                                                              │
├──────┴───────────────────────────────────────────────────────────────┤
│ ⎇ main  ✓ synced   🌙 night   3 todo · 1 zoomies   void   ⌘K for commands│  status bar (VS Code style)
└──────────────────────────────────────────────────────────────────────┘
```

- Task column: max-width **720 px**, centered, glass panel.
- The wallpaper must stay **visible** around the column. Don't fill the viewport with UI.
- The **status bar** is a signature element: a slim, VS Code-style bar showing branch (`main`), sync state, time slot, counts and theme name.

### 3.2 Mobile (< 768 px)

- Full-width glass column with 12 px side gutters; the wallpaper shows above the list and in the gutters.
- Bottom tab bar: **Mine · Theirs · Done · ⋯**.
- Floating add button (paw icon) opens a bottom-sheet quick-add with the keyboard raised.
- Mascot sits small at top-right.
- Swipe gestures on cards (UX-07).

### 3.3 Breakpoints

| Name  | Min width | Notes                                   |
| ----- | --------- | --------------------------------------- |
| `sm`  | 360       | Base mobile                             |
| `md`  | 768       | Tablet: rail collapses to icons         |
| `lg`  | 1024      | Desktop layout                          |
| `xl`  | 1440      | Column stays 720; more wallpaper shows  |
| `2xl` | 1920+     | Mascot and status bar scale up slightly |

---

## 4. Themes

Two complete themes. **Default mapping:** User A → **Void**, User B → **Mochi** (configurable). Either user can switch.

Themes are applied as `<html data-theme="void|mochi" data-slot="morning|afternoon|evening|night">`. All values below are CSS custom properties. Components **never** hard-code colors, fonts, radii or durations.

### 4.1 Theme "Void" — black cat in a midnight terminal

| Token              | Value                                | Use                                    |
| ------------------ | ------------------------------------ | -------------------------------------- |
| `--c-glass`        | `rgba(10, 12, 20, 0.58)`             | Panel background                       |
| `--c-glass-border` | `rgba(255, 255, 255, 0.08)`          | 1 px inner border                      |
| `--c-surface`      | `#0E111A`                            | Solid fallback / sheets                |
| `--c-text`         | `#E6EDF3`                            | Primary text                           |
| `--c-text-muted`   | `#8B949E`                            | Meta text                              |
| `--c-accent`       | `#7CFFB2`                            | Terminal green: focus, checkbox, caret |
| `--c-accent-2`     | `#8AB4FF`                            | Links, tags                            |
| `--c-warn`         | `#FFB86C`                            | Today / high                           |
| `--c-danger`       | `#FF6B81`                            | Overdue / delete / error               |
| `--c-glow`         | `0 0 24px rgba(124, 255, 178, 0.35)` | Focus + completion glow                |
| `--font-display`   | `Space Grotesk`                      | Headings, greeting                     |
| `--font-body`      | `Inter`                              | Body                                   |
| `--font-mono`      | `JetBrains Mono`                     | Quick-add, tags, status bar            |
| `--radius-card`    | `10px`                               | Slightly sharp, techy                  |

- **Mascot "Byte":** sleek black cat with glowing green eyes. Idle: slow blink, tail flick, occasional ear twitch.
- **Checkbox:** a terminal `[ ]`. On complete it types `[x]` character by character (60 ms), then a green paw stamp appears.
- **Completion copy (random):** `feat: shipped it ✓` · `fix: one less bug` · `chore: fed the cat` · `merged into main`.
- **Cursor detail:** block caret `▌` blinking in quick-add.
- **Sound (optional):** soft mechanical-keyboard click on complete, low "mrrp" on error.

### 4.2 Theme "Mochi" — calico cat in a pastel IDE

| Token              | Value                                            | Use                          |
| ------------------ | ------------------------------------------------ | ---------------------------- |
| `--c-glass`        | `rgba(255, 247, 251, 0.68)`                      | Panel background             |
| `--c-glass-border` | `rgba(255, 255, 255, 0.55)`                      | Inner border                 |
| `--c-surface`      | `#FFF7FB`                                        | Solid fallback               |
| `--c-text`         | `#2B2140`                                        | Primary text                 |
| `--c-text-muted`   | `#6E6487`                                        | Meta                         |
| `--c-accent`       | `#FF7FA8`                                        | Sakura pink: focus, checkbox |
| `--c-accent-2`     | `#A98BFF`                                        | Lavender: tags, links        |
| `--c-mint`         | `#5CCFB8`                                        | Success sparkle              |
| `--c-warn`         | `#F5A25D`                                        | Today / high                 |
| `--c-danger`       | `#E5536F`                                        | Overdue / delete             |
| `--c-glow`         | `0 0 24px rgba(255, 127, 168, 0.35)`             | Focus + completion glow      |
| `--font-display`   | `Fredoka`                                        | Headings, greeting           |
| `--font-body`      | `Nunito`                                         | Body                         |
| `--font-mono`      | `Victor Mono` (use its cursive italics for tags) | Quick-add, tags, status bar  |
| `--radius-card`    | `18px`                                           | Soft, round                  |

- **Mascot "Mochi":** round calico cat. Idle: kneading paws, ears perk on events, sleepy loaf pose when idle.
- **Checkbox:** a round paw pad. Pressing "boops" it (squash and stretch), then pink sparkles appear.
- **Completion copy (random):** `✨ merged with love` · `purr~ done!` · `one more for the cat tree` · `pushed to main, nya`.
- **Sound (optional):** soft bubble pop on complete, tiny "mew" on error.

> Names and colors are a starting point. The UI Agent may tune values to pass contrast, but must keep each theme's character.
>
> **Current values (2026-11-15):** the source of truth is `apps/web/src/styles/themes/*.css`, verified by `pnpm wallpapers:contrast`. Mochi uses three pinks: `#C93368` text + filled buttons, `#E0457A` large text / borders / focus ring, `#FF7FA8` decorative only (D-022). Over the real wallpapers, Mochi glass is 0.95 in every slot rather than 0.60 at night (D-023, Q13). Other tuned tokens are listed in status.md D-023.

### 4.3 Shared tokens

| Token           | Value                                                              |
| --------------- | ------------------------------------------------------------------ |
| `--blur-glass`  | `20px` (`backdrop-filter: blur(var(--blur-glass)) saturate(140%)`) |
| `--noise`       | 3% opacity SVG noise overlay on glass (prevents gradient banding)  |
| `--space-1…8`   | 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px                             |
| `--radius-chip` | `999px`                                                            |
| `--shadow-card` | `0 1px 0 var(--c-glass-border) inset, 0 8px 24px rgba(0,0,0,.18)`  |
| `--shadow-lift` | `0 16px 40px rgba(0,0,0,.28)` (dragging / hover)                   |

Where `backdrop-filter` is unsupported, raise the glass alpha by +0.25.

### 4.4 Ambient time tint (THEME-03)

A full-screen overlay at z-20 (`mix-blend-mode: soft-light`), crossfaded with the wallpaper:

| Slot      | Void tint                | Mochi tint                                                                   |
| --------- | ------------------------ | ---------------------------------------------------------------------------- |
| morning   | warm gold `#FFD27A` @ 6% | peach `#FFC9A8` @ 8%                                                         |
| afternoon | none                     | none                                                                         |
| evening   | amber `#FF9F5A` @ 8%     | rose `#FF8FB1` @ 8%                                                          |
| night     | indigo `#3B3F9E` @ 12%   | indigo `#4B3F8F` @ 10%, and glass alpha drops to 0.60 with text auto-checked |

Greeting text by slot:

- **morning:** "good morning, {name}. coffee's warm, cat's awake."
- **afternoon:** "good afternoon, {name}. peak productivity, peak nap."
- **evening:** "good evening, {name}. ship it before dinner?"
- **night:** "it's late, {name}. the cat is judging your commit times."

---

## 5. Typography

| Role                             | Size / line-height               | Font             |
| -------------------------------- | -------------------------------- | ---------------- |
| Greeting (desktop)               | 28 / 34, weight 600              | `--font-display` |
| Section header ("to-do", "done") | 13 / 16, uppercase, +6% tracking | `--font-mono`    |
| Task title                       | 16 / 24, weight 500              | `--font-body`    |
| Meta / chips                     | 12 / 16                          | `--font-mono`    |
| Quick-add                        | 16 / 24                          | `--font-mono`    |
| Status bar                       | 12 / 16                          | `--font-mono`    |

Mobile: greeting is 22/28. Never go below 12 px.

---

## 6. Screens & components

### 6.1 Login screen — _the one loading moment, make it magical_

1. The **current slot's wallpaper** is already playing (poster first, then video).
2. Center: **two cat avatars** (Byte and Mochi) with the users' display names underneath. Hover makes the cat lift its head; idle makes it blink.
3. **Tap your cat →** the UI **instantly re-themes** to that user's theme (pre-theming), the other cat slides away, and a password field slides up. Behind the scenes, prefetch that theme's fonts, mascot Lottie and the app chunk.
4. Password field is styled as a terminal: `password for {name}: ▌`. Characters show as `•` paw dots.
5. **Submit → loader:** the mascot's tail swishes while the line types `authenticating... (kneading the server)`. Keep it ≤ 1 s, with a looped animation in case it takes longer.
6. **Success:** a View Transition where the mascot **jumps** from the center to its corner in the app shell (shared element), and the task column rises in with a staggered list (30 ms per card, max 8).
7. **Failure:** the field shakes (3 × 6 px, 300 ms), the mascot flattens its ears and the error line appears in danger color.
8. A small "← not you?" link returns to the cat picker.

> Confirmed: cat-avatar picker (status.md Q3).

### 6.2 Quick-add input

- Looks like a shell prompt: `~/tasks $ meow add "▌"`.
- Rotating placeholders: `"fix the flaky test"`, `"refactor without crying"`, `"buy treats #life @tomorrow"`.
- Inline syntax tokens (`#tag`, `!high`, `@today`) highlight live like code tokens.
- On Enter the text "flies" from the input into the new card's position (Motion `layoutId`).

### 6.3 Task card

```
┌─ /\_/\ ───────────────────────────────────────┐   ← ears pop out on hover/focus
│ [🐾]  fix flaky test in auth suite            │
│       #ci  #backend   !high   ◷ today    ↑    │   ← "↑" = unpushed marker (only when pending)
└───────────────────────────────────────────────┘
```

- **Signature detail:** two small triangular **cat ears** peek out of the card's top edge on hover/focus (translateY 6 px → 0, 120 ms).
- Tags look like syntax: `#tag` in `--c-accent-2`, mono font.
- Priority `zoomies` shows a tiny running-cat icon plus the label; `high` shows an up arrow plus the label. Never color alone.
- Done cards: 60% opacity, title struck through, mascot-colored check.
- Pending sync: a small `↑` that gently pulses. On failure it becomes a `⚠` with a retry tooltip.
- Drag handle (desktop) appears on hover at the left edge as a 2×3 dot grid shaped like a paw.

### 6.4 Partner view ("Theirs")

- Shows everything read-only, including notes (Q5). No boop reaction in v1 (Q6).
- **Concept: peeking through the window at their desk.** The column frame takes on the **partner's theme** (their accent, fonts and mascot, small, at the column's top edge), while _your_ wallpaper stays behind it.
- Header: `🔒 read-only · you're peeking at {partner}'s desk`.
- Cards have no hover ears, no checkbox press and no drag handle. The cursor is the default.
- Switching Mine ↔ Theirs: content slides horizontally (direction matches tab order), and the wallpaper parallaxes 2% in the same direction.
- Live updates (PART-02): a new or changed card glows briefly in the partner's accent.

### 6.5 Command palette

- Glass modal, mono font, prompt style `> `. Grouped results: Tasks · Views · Theme · Settings.
- Opens with a scale 0.96 → 1 plus fade (160 ms).

### 6.6 Status bar

`⎇ main · ✓ synced · ☀ afternoon · 5 todo · 1 zoomies · mochi · ⌘K`

- Sync segment states: `✓ synced`, `↑ 2 unpushed` (clickable), `⚠ offline`.
- The time-slot icon morphs at slot change.

### 6.7 Toasts

- Bottom-center, glass, mono. The Undo action is underlined in accent color. A progress bar shrinks over 5 s.

### 6.8 Settings sheet

Theme picker (live preview cards), wallpaper motion (Auto/On/Off), reduced motion (System/On/Off), sound (Off/On), keyboard shortcut sheet, logout.

### 6.9 Error / 404 pages

- 404: the mascot knocks a glass off a table. Copy: "404 — this page got knocked off the table."
- Generic error: "something hissed. we've kept your changes locally."

---

## 7. Motion system

### 7.1 Tokens (`apps/web/src/motion/tokens.ts`)

| Token             | Value                        | Use                           |
| ----------------- | ---------------------------- | ----------------------------- |
| `dur.instant`     | 90 ms                        | Press feedback                |
| `dur.fast`        | 160 ms                       | Hovers, small fades           |
| `dur.base`        | 240 ms                       | Most UI transitions           |
| `dur.slow`        | 400 ms                       | Panels, sheets, theme switch  |
| `dur.scenic`      | 800 ms                       | Celebrations, login morph     |
| `dur.wallpaper`   | 2000 ms                      | Slot crossfade                |
| `ease.standard`   | `cubic-bezier(0.2, 0, 0, 1)` | Default                       |
| `ease.emphasized` | `cubic-bezier(0.3, 0, 0, 1)` | Entrances                     |
| `ease.exit`       | `cubic-bezier(0.4, 0, 1, 1)` | Exits (faster than entrances) |
| `spring.snappy`   | stiffness 500, damping 30    | Checkbox, chips               |
| `spring.bouncy`   | stiffness 300, damping 15    | Task enter, mascot jumps      |
| `spring.gentle`   | stiffness 120, damping 20    | Layout shifts, reorder        |
| `stagger.list`    | 30 ms per item, max 8 items  | List entrances                |

### 7.2 Rules

- Animate only `transform`, `opacity` and `filter`. Use Motion `layout` for list changes.
- Exits are ~30% faster than entrances.
- Only **one** celebratory animation plays at a time; queue the rest.
- Particles render on a single shared canvas, never as DOM nodes.
- Pause all ambient animation (mascot idle, wallpaper) when the tab is hidden.

### 7.3 Micro-interaction catalogue

| Trigger                | Animation                                                                                                                                                                                                                                                                                                           | Duration                 | Reduced-motion fallback         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------- |
| Task created           | Text flies from input to card; card drops in with `spring.bouncy` (slight overshoot); mascot ears perk                                                                                                                                                                                                              | ~350 ms                  | Card fades in 150 ms            |
| Task completed         | Checkbox: Void types `[x]`, Mochi boops the paw → paw stamp scales 0 → 1.2 → 1 → 6–10 paw-print particles → strikethrough draws left to right (300 ms) → completion copy appears as a small toast-like tag on the card for 1.2 s → after 600 ms the card glides to Done → mascot slow-blinks (the cat "I love you") | ≤ 800 ms before the move | Instant check + fade to Done    |
| Task reopened          | Reverse strikethrough; card glides back; no particles                                                                                                                                                                                                                                                               | 300 ms                   | Fade                            |
| Task deleted           | **Paw swat:** a cat paw slides in from the right edge, taps the card, and the card spins slightly (8°) and flies off-screen like it was knocked off a table                                                                                                                                                         | 450 ms                   | Fade out 150 ms                 |
| Undo delete            | Card drops back from above into its slot                                                                                                                                                                                                                                                                            | 300 ms                   | Fade in                         |
| Card hover / focus     | Lift 2 px, shadow → `--shadow-lift`, **cat ears pop up**                                                                                                                                                                                                                                                            | 120 ms                   | Shadow change only              |
| Drag start             | Card scales 1.02 and tilts 2°, others make room with `spring.gentle`                                                                                                                                                                                                                                                | —                        | No tilt or scale                |
| Save failed / rollback | Card shakes 3 × 6 px; 200 ms red flash on the border; mascot hisses (ears flat)                                                                                                                                                                                                                                     | 300 ms                   | Border flash only               |
| Theme switch           | View Transition circular reveal from the click point                                                                                                                                                                                                                                                                | 500 ms                   | 150 ms crossfade                |
| Mine ↔ Theirs          | Horizontal slide + 2% wallpaper parallax                                                                                                                                                                                                                                                                            | 300 ms                   | Crossfade                       |
| Slot change            | Wallpaper crossfade + tint crossfade + greeting text morph (old letters fade out, new letters type in)                                                                                                                                                                                                              | 2000 ms                  | Instant swap at reduced opacity |
| Cursor move (desktop)  | Mascot eyes follow the cursor (rAF-throttled, max 6 px pupil travel)                                                                                                                                                                                                                                                | continuous               | Static eyes                     |
| Idle 60 s              | Mascot curls up and "zzz" floats; wakes with a stretch on next input                                                                                                                                                                                                                                                | —                        | Static sleeping pose            |
| All tasks done         | Mascot walks onto the column and curls on a keyboard; message "inbox zero. nap time." with a gentle paw-print burst                                                                                                                                                                                                 | 1.5 s, once              | Static message                  |
| Login success          | Shared-element jump of the mascot + staggered list rise                                                                                                                                                                                                                                                             | 800 ms                   | Crossfade                       |
| Login failure          | Field shake + mascot ears flat                                                                                                                                                                                                                                                                                      | 300 ms                   | Message only                    |
| Button press           | Scale 0.97                                                                                                                                                                                                                                                                                                          | 90 ms                    | None                            |

### 7.4 Reduced motion

- Use Motion's `useReducedMotion()` plus our own setting (System / On / Off) from Zustand.
- Every variant in `src/motion/variants.ts` must export a `reduced` version. Code review rejects animations without one.

---

## 8. Mascot animation states

**v1 (D-008):** build each mascot as a layered inline SVG (head, ears, eyes, tail, paws as separate groups) animated with CSS/Motion. Later these can be swapped for dotLottie files behind the same `Mascot` component API.

States per mascot (Byte, Mochi):

| State       | Loop? | Notes                                              |
| ----------- | ----- | -------------------------------------------------- |
| `idle`      | yes   | Breathing + blink + tail (Byte) / kneading (Mochi) |
| `perk`      | no    | Ears up (task created)                             |
| `happy`     | no    | Slow blink / purr wiggle (task done)               |
| `hiss`      | no    | Ears flat (error)                                  |
| `swat`      | no    | Paw swipe (delete; can be a separate SVG paw)      |
| `sleep`     | yes   | Curled + zzz                                       |
| `wake`      | no    | Stretch                                            |
| `jump`      | no    | Login → corner                                     |
| `celebrate` | no    | All-clear                                          |

Target size ≤ 30 KB per SVG mascot (≤ 60 KB if replaced by dotLottie later). Lazy-load the partner's mascot only when the partner view opens.

---

## 9. Voice & copy

- **Tone:** lowercase-friendly, warm, nerdy. **At most one pun per screen.** Never sarcastic about the user, only the cat judges.
- Use dev metaphors: push/pull, merge, commit, main branch, status.

| Context             | Copy                                                          |
| ------------------- | ------------------------------------------------------------- |
| Empty To-Do         | "nothing to do. the cat approves. 🐾"                         |
| Empty Done          | "no commits yet today."                                       |
| Empty partner list  | "{partner}'s desk is clear. suspicious."                      |
| No search results   | "grep found nothing. try another word?"                       |
| Offline             | "connection's hissing — changes saved locally."               |
| Back online         | "reconnected. pushing N changes…"                             |
| Sync failed         | "couldn't push '{title}'. retry?"                             |
| Rate limited        | "too many tries. the cat needs a nap — try again in {m} min." |
| Wrong password      | "wrong password — the cat is judging you."                    |
| Logout with pending | "you have N unpushed changes. push before leaving?"           |

---

## 10. Accessibility

- Contrast: AA for all text on glass across every theme × slot (automated check against wallpaper posters).
- Focus ring: 2 px `--c-accent` + `--c-glow`, offset 2 px, always visible on keyboard focus.
- `aria-live="polite"` region announces: "task added", "task completed", "task deleted, undo available", "sync failed".
- Priority and due state are shown with an icon **and** text, never color alone.
- Touch targets ≥ 44 px. Sounds are off by default.
- Decorative media (wallpaper, mascot, particles) is `aria-hidden`.

---

## 11. Avoid

- Generic dashboard templates, default component-library looks, purple-to-blue gradients everywhere.
- Cute at the cost of clarity (tiny fonts, low-contrast pastels on bright wallpapers).
- Animating `width`, `height`, `top` or `left`, or causing layout thrash.
- More than one simultaneous "look at me" animation.
- Any third-party or copyrighted cat characters. All mascots and illustrations are original.
