import { useState } from 'react';
import { Lock, Pause, Play, Square, X } from 'lucide-react';
import {
  FOCUS_PRESETS,
  dayKeyAt,
  focusedMs,
  isActiveFocus,
  plannedMs,
  remainingMs,
  type FocusPreset,
  type FocusSession,
} from '@purr/shared';
import { runFocus } from '../../app/queryClient';
import { Modal } from '../../components/ui/Modal';
import { newId } from '../../lib/ids';
import { announce } from '../../stores/announceStore';
import { useUiStore } from '../../stores/uiStore';
import { useMe, usePartner } from '../auth/session';
import { Mascot } from '../mascot/Mascot';
import { FlipClock } from './FlipClock';
import { clockDigits, formatDuration, formatTargetHours, hoursMinutesDigits } from './format';
import {
  activeSession,
  justCompleted,
  useFocusSummary,
  useMyFocus,
  useNow,
  usePartnerFocus,
} from './hooks';
import { TargetEditor } from './TargetEditor';
import { WeekCalendar } from './WeekCalendar';

const presetLabel = (p: FocusPreset) => (p >= 60 ? `${p / 60} h` : `${p} min`);
const nowIso = () => new Date().toISOString();

interface DeskProps {
  sessions: FocusSession[];
  targetMin: number;
  name: string;
  readOnly?: boolean;
}

/** One person's focus desk: clock, controls (own desk only), today vs target, 7-day calendar. */
function FocusDesk({ sessions, targetMin, name, readOnly }: DeskProps) {
  const [preset, setPreset] = useState<FocusPreset>(50);
  const last = sessions[sessions.length - 1];
  const recentDone =
    last?.status === 'completed' && !!last.endedAt && Date.now() - Date.parse(last.endedAt) < 8000;
  const now = useNow(sessions.some(isActiveFocus) || recentDone);
  const active = activeSession(sessions, now);
  const cheer = justCompleted(sessions, now);
  const summary = useFocusSummary(sessions, now);
  const targetMs = targetMin * 60_000;
  const paused = active?.status === 'paused';

  const left = active ? remainingMs(active, now) : 0;
  const text = active
    ? clockDigits(left, active.presetMin >= 60)
    : hoursMinutesDigits(summary.todayMs);
  const label = active
    ? `${Math.ceil(left / 60_000)} minutes left${paused ? ', paused' : ''}`
    : `${formatDuration(summary.todayMs)} focused today`;

  const start = () => {
    void runFocus({
      kind: 'start',
      input: { id: newId(), day: dayKeyAt(Date.now()), presetMin: preset, startedAt: nowIso() },
    });
    announce(`${presetLabel(preset)} focus session started`);
  };
  const act = (action: 'pause' | 'resume' | 'stop') => {
    if (!active) return;
    void runFocus({ kind: 'action', id: active.id, action, at: nowIso() });
    announce(action === 'stop' ? 'focus session stopped' : `focus ${action}d`);
  };

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col items-center gap-7 px-4 pb-10 md:gap-9">
      <p className="font-mono text-[13px] text-muted">
        {active
          ? paused
            ? `paused · ${presetLabel(active.presetMin)} session`
            : `deep focus · ${presetLabel(active.presetMin)} session`
          : readOnly
            ? `${name.toLowerCase()} isn't focusing right now · today so far`
            : 'focused today · pick a session'}
      </p>

      {cheer && (
        <p
          role="status"
          className="focus-cheer rounded-full px-5 py-2 font-display text-[18px] font-semibold md:text-[22px]"
          style={{ background: 'var(--c-accent)', color: 'var(--c-on-accent)' }}
        >
          {readOnly
            ? `${name} just finished ${presetLabel(cheer.presetMin)} of focus 🎉`
            : `good job, ${name.toLowerCase()}! ${presetLabel(cheer.presetMin)} of deep focus 🐾`}
        </p>
      )}

      <div className={active && !paused ? 'flip-running' : undefined}>
        <FlipClock text={text} label={label} dim={paused || (!active && !summary.todayMs)} />
      </div>

      {active && (
        <div
          className="focus-progress h-1.5 w-full max-w-[520px] overflow-hidden rounded-full"
          style={{ background: 'var(--c-glass-border)' }}
          aria-hidden="true"
        >
          <span style={{ transform: `scaleX(${focusedMs(active, now) / plannedMs(active)})` }} />
        </div>
      )}

      {!readOnly && (
        <div className="flex flex-col items-center gap-4">
          {active ? (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => act(paused ? 'resume' : 'pause')}
                className="press flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-semibold text-on-accent"
              >
                {paused ? (
                  <Play size={18} aria-hidden="true" />
                ) : (
                  <Pause size={18} aria-hidden="true" />
                )}
                {paused ? 'resume' : 'pause'}
              </button>
              <button
                type="button"
                onClick={() => act('stop')}
                className="chip press flex min-h-12 items-center gap-2 px-6 hover:bg-hover"
              >
                <Square size={16} aria-hidden="true" /> stop
              </button>
            </div>
          ) : (
            <>
              <div role="radiogroup" aria-label="session length" className="flex gap-2">
                {FOCUS_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={preset === p}
                    onClick={() => setPreset(p)}
                    className={`chip press min-h-11 px-5 font-mono ${preset === p ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-hover'}`}
                  >
                    {presetLabel(p)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={start}
                className="press flex min-h-12 items-center gap-2 rounded-full bg-accent px-8 font-semibold text-on-accent"
              >
                <Play size={18} aria-hidden="true" /> start focus
              </button>
            </>
          )}
        </div>
      )}

      <section
        aria-label="today's progress"
        className="flex w-full max-w-[560px] flex-col gap-2 rounded-card p-4"
        style={{ background: 'var(--c-surface)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[14px]">
            today <span className="font-semibold">{formatDuration(summary.todayMs)}</span>
            <span className="text-muted"> / {formatTargetHours(targetMin)} target</span>
          </p>
          {readOnly ? null : <TargetEditor targetMin={targetMin} />}
        </div>
        <div
          className="focus-progress h-2 overflow-hidden rounded-full"
          style={{ background: 'var(--c-glass-border)' }}
          role="progressbar"
          aria-label="daily target progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(1, summary.todayMs / targetMs) * 100)}
        >
          <span
            style={{
              transform: `scaleX(${Math.min(1, summary.todayMs / targetMs)})`,
              background: summary.todayMs >= targetMs ? 'var(--c-mint)' : undefined,
            }}
          />
        </div>
      </section>

      <div className="w-full max-w-[720px]">
        <WeekCalendar
          days={summary.days}
          today={summary.today}
          targetMin={targetMin}
          weekMs={summary.weekMs}
        />
      </div>
    </div>
  );
}

/** Full-screen focus overlay (FOCUS-01, FOCUS-07). Lazy-loaded. */
export function FocusSheet() {
  const me = useMe();
  const partner = usePartner();
  const tab = useUiStore((s) => s.focusTab);
  const set = useUiStore((s) => s.set);
  const mine = useMyFocus();
  const theirs = usePartnerFocus();
  if (!me || !partner) return null;
  const close = () => set({ focusOpen: false });
  const tabs = [
    { id: 'mine' as const, label: 'mine' },
    { id: 'partner' as const, label: partner.displayName.toLowerCase() },
  ];

  return (
    <Modal
      open
      onClose={close}
      label="focus"
      kind="full"
      className="flex h-full w-full flex-col overflow-y-auto"
    >
      <header className="sticky top-0 z-10 flex items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3 md:px-6 md:pt-5">
        <h2 className="font-display text-[22px] font-semibold">focus</h2>
        <div role="tablist" aria-label="whose focus" className="mx-auto flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`focus-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="focus-panel"
              onClick={() => set({ focusTab: t.id })}
              className={`chip press min-h-11 px-4 ${tab === t.id ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-hover'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={close}
          className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-hover"
          aria-label="close focus"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div
        id="focus-panel"
        role="tabpanel"
        aria-labelledby={`focus-tab-${tab}`}
        className="flex flex-1 flex-col"
        data-theme={tab === 'partner' ? partner.themeId : undefined}
        style={{ color: 'var(--c-text)' }}
      >
        {tab === 'mine' ? (
          <FocusDesk sessions={mine} targetMin={me.focusTargetMin} name={me.displayName} />
        ) : (
          <>
            <div className="flex items-center justify-center gap-3 pb-4">
              <Mascot kind={partner.mascot} size={40} />
              <p className="flex items-center gap-2 font-mono text-[13px] text-muted">
                <Lock size={13} aria-hidden="true" className="text-accent" />
                <span>
                  <span className="text-accent">read-only</span> · {partner.displayName}&apos;s
                  focus
                </span>
              </p>
            </div>
            <FocusDesk
              sessions={theirs}
              targetMin={partner.focusTargetMin}
              name={partner.displayName}
              readOnly
            />
          </>
        )}
      </div>
    </Modal>
  );
}
