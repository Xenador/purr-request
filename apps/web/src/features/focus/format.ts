const pad = (n: number) => String(n).padStart(2, '0');

/** Countdown digits: `MM:SS`, or `H:MM:SS` when `withHours`. Rounds up so 0:00 means done. */
export function clockDigits(ms: number, withHours: boolean): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return withHours ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m + h * 60)}:${pad(s)}`;
}

/** Duration as `HH:MM` for the idle clock (today's total). */
export function hoursMinutesDigits(ms: number): string {
  const totalMin = Math.floor(Math.max(0, ms) / 60_000);
  return `${pad(Math.floor(totalMin / 60))}:${pad(totalMin % 60)}`;
}

/** Human duration: `2h 05m`, `45m`, `0m`. */
export function formatDuration(ms: number): string {
  const totalMin = Math.floor(Math.max(0, ms) / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h ? `${h}h ${pad(m)}m` : `${m}m`;
}

/** Target as hours: 240 → `4h`, 90 → `1.5h`, 45 → `0.75h`. */
export const formatTargetHours = (min: number) => `${Number((min / 60).toFixed(2))}h`;

/** Short weekday for a `YYYY-MM-DD` key (calendar is IST, so format in UTC on the key itself). */
export function weekday(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

export const dayOfMonth = (day: string) => Number(day.slice(8, 10));
