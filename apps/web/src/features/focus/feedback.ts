import { ApiError } from '../../lib/api';
import { announce } from '../../stores/announceStore';
import { mascotEmit } from '../mascot/mascotStore';
import { playSound } from '../theme/sound';
import type { FocusVars } from './cache';

const what = (v: FocusVars) =>
  v.kind === 'target'
    ? 'your focus target'
    : v.kind === 'start'
      ? 'that focus session'
      : `the ${v.action}`;

/** Called once a focus mutation has exhausted its retries and been rolled back. */
export function reportFocusFailure(v: FocusVars, err: unknown) {
  const permanent = err instanceof ApiError && !err.retryable;
  mascotEmit('error');
  playSound('error');
  announce('focus sync failed');
  const message = permanent
    ? `couldn't save ${what(v)}: ${err.message}`
    : `couldn't push ${what(v)}. retry?`;
  // sonner is loaded on demand: this module is reachable from the login bundle via the query client.
  void import('sonner').then(({ toast }) =>
    toast.error(message, {
      id: 'focus-fail',
      duration: 8000,
      ...(permanent
        ? {}
        : {
            action: {
              label: 'Retry',
              onClick: () => {
                void import('../../app/queryClient').then(({ runFocus }) => runFocus(v));
              },
            },
          }),
    }),
  );
}
