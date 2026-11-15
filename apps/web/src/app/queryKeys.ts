export const qk = {
  bootstrap: ['bootstrap'] as const,
  mine: ['tasks', 'mine'] as const,
  partner: ['tasks', 'partner'] as const,
  publicUsers: ['auth', 'users'] as const,
};

export const mk = {
  create: ['tasks', 'create'] as const,
  update: ['tasks', 'update'] as const,
  remove: ['tasks', 'delete'] as const,
  restore: ['tasks', 'restore'] as const,
  prefs: ['me', 'preferences'] as const,
};

/** All own-task mutations share one scope so they run strictly in order (UX-05). */
export const TASK_SCOPE = { id: 'tasks' } as const;
