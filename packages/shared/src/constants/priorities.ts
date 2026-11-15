export const PRIORITIES = ['low', 'normal', 'high', 'zoomies'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUSES = ['todo', 'doing', 'done'] as const;
export type Status = (typeof STATUSES)[number];
