import type { DayTotal } from '@purr/shared';
import { PawIcon } from '../../components/ui/icons';
import { dayOfMonth, formatDuration, weekday } from './format';

const R = 18;
const C = 2 * Math.PI * R;

/** Last 7 days, oldest → today: a progress ring per day against the daily target (FOCUS-04). */
export function WeekCalendar({
  days,
  today,
  targetMin,
  weekMs,
}: {
  days: DayTotal[];
  today: string;
  targetMin: number;
  weekMs: number;
}) {
  const targetMs = targetMin * 60_000;
  const daysMet = days.filter((d) => d.ms >= targetMs).length;
  return (
    <section aria-labelledby="focus-week" className="flex w-full flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id="focus-week" className="section-label">
          last 7 days
        </h3>
        <p className="font-mono text-[12px] text-muted">{daysMet}/7 days on target</p>
      </div>
      <ol className="grid grid-cols-7 gap-1.5 md:gap-3">
        {days.map((d) => {
          const pct = Math.min(1, targetMs ? d.ms / targetMs : 0);
          const met = d.ms >= targetMs;
          const isToday = d.day === today;
          return (
            <li
              key={d.day}
              aria-label={`${weekday(d.day)} ${dayOfMonth(d.day)}: ${formatDuration(d.ms)} focused${met ? ', target met' : ''}`}
              className="flex flex-col items-center gap-1 rounded-card px-0.5 py-2 md:py-3"
              style={{
                background: 'var(--c-surface)',
                outline: isToday ? '2px solid var(--c-accent-ui)' : undefined,
                outlineOffset: -2,
              }}
            >
              <span className="font-mono text-[11px] text-muted uppercase" aria-hidden="true">
                {isToday ? 'today' : weekday(d.day)}
              </span>
              <span className="relative grid place-items-center" aria-hidden="true">
                <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
                  <circle
                    cx="22"
                    cy="22"
                    r={R}
                    fill="none"
                    strokeWidth="4"
                    style={{ stroke: 'var(--c-glass-border)' }}
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={R}
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap={pct > 0 ? 'round' : 'butt'}
                    strokeDasharray={C}
                    strokeDashoffset={C * (1 - pct)}
                    style={{
                      stroke: met ? 'var(--c-mint)' : 'var(--c-accent)',
                      transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0, 0, 1)',
                    }}
                  />
                </svg>
                <span className="absolute font-display text-[13px] font-semibold">
                  {met ? <PawIcon size={16} className="text-paw" /> : dayOfMonth(d.day)}
                </span>
              </span>
              <span className="font-mono text-[11px] md:text-[12px]" aria-hidden="true">
                {formatDuration(d.ms)}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-center font-mono text-[13px] text-muted">
        7-day total · <span className="text-text">{formatDuration(weekMs)}</span> · avg{' '}
        {formatDuration(weekMs / 7)}/day
      </p>
    </section>
  );
}
