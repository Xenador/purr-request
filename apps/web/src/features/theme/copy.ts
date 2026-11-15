import type { ThemeId, TimeSlot } from '@purr/shared';

/** Completion copy per theme (design.md §4.1, §4.2). */
export const COMPLETION_COPY: Record<ThemeId, string[]> = {
  void: ['feat: shipped it ✓', 'fix: one less bug', 'chore: fed the cat', 'merged into main'],
  mochi: ['✨ merged with love', 'purr~ done!', 'one more for the cat tree', 'pushed to main, nya'],
};

export const randomCompletion = (theme: ThemeId) => {
  const list = COMPLETION_COPY[theme];
  return list[Math.floor(Math.random() * list.length)] ?? list[0]!;
};

/** Greeting by slot (design.md §4.4). */
export function greeting(slot: TimeSlot, name: string): string {
  const n = name.toLowerCase();
  switch (slot) {
    case 'morning':
      return `good morning, ${n}. coffee's warm, cat's awake.`;
    case 'afternoon':
      return `good afternoon, ${n}. peak productivity, peak nap.`;
    case 'evening':
      return `good evening, ${n}. ship it before dinner?`;
    case 'night':
      return `it's late, ${n}. the cat is judging your commit times.`;
  }
}

export const QUICK_ADD_PLACEHOLDERS = [
  'fix the flaky test',
  'refactor without crying',
  'buy treats #life @tomorrow',
  'review PR #review !high',
  'deploy before the cat wakes up @today',
];
