export const qk = {
  bootstrap: ['bootstrap'] as const,
  mine: ['tasks', 'mine'] as const,
  partner: ['tasks', 'partner'] as const,
  publicUsers: ['auth', 'users'] as const,
  focusMine: ['focus', 'mine'] as const,
  focusPartner: ['focus', 'partner'] as const,
};

export const mk = {
  create: ['tasks', 'create'] as const,
  update: ['tasks', 'update'] as const,
  remove: ['tasks', 'delete'] as const,
  restore: ['tasks', 'restore'] as const,
  prefs: ['me', 'preferences'] as const,
  focusStart: ['focus', 'start'] as const,
  focusAction: ['focus', 'action'] as const,
  focusTarget: ['focus', 'target'] as const,
};

/** All own-task mutations share one scope so they run strictly in order (UX-05). */
export const TASK_SCOPE = { id: 'tasks' } as const;

/** Focus mutations run strictly in order too (start -> pause -> resume must not reorder). */
export const FOCUS_SCOPE = { id: 'focus' } as const;
