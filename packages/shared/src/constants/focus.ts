/** Focus session presets, in minutes (FOCUS-01). */
export const FOCUS_PRESETS = [30, 50, 120] as const;
export type FocusPreset = (typeof FOCUS_PRESETS)[number];

/** Days of focus history kept, today included (FOCUS-06). Older days expire via a TTL index. */
export const FOCUS_RETENTION_DAYS = 7;

/** Day boundaries are IST for both users (assumption A6): UTC+5:30. */
export const FOCUS_TZ_OFFSET_MIN = 330;

/** Daily focus target, in minutes (FOCUS-05). */
export const FOCUS_TARGET_DEFAULT_MIN = 240;
export const FOCUS_TARGET_MIN = 15;
export const FOCUS_TARGET_MAX = 960;

export const FOCUS_STATUSES = ['running', 'paused', 'completed', 'stopped'] as const;
export type FocusStatus = (typeof FOCUS_STATUSES)[number];

export const FOCUS_ACTIONS = ['pause', 'resume', 'stop', 'complete'] as const;
export type FocusAction = (typeof FOCUS_ACTIONS)[number];
