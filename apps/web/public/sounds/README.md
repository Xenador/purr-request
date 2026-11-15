# Theme sounds

Drop sample files here; missing ones fall back to a built-in synthesized sound.

```
sounds/
├─ void/      complete.mp3 · delete.mp3 · error.mp3 · login.mp3
└─ mochi/     complete.mp3 · delete.mp3 · error.mp3 · login.mp3
```

- Names must match exactly: `complete`, `delete`, `error`, `login` (a meow when you log in; ≤ 1 s). Format: `.mp3`, `.ogg` or `.wav`.
- Mood (design.md §4): **void** = soft mechanical-keyboard click (complete), low "mrrp" (error).
  **mochi** = soft bubble pop (complete), tiny "mew" (error). `delete` plays with the paw swat.
- Keep them short (≤ 0.5 s), quiet and trimmed (no silence at the start), ideally ≤ 30 KB each.
- Sounds are off by default; turn them on in Settings → sound.
- Only use files you own or have rights to.
