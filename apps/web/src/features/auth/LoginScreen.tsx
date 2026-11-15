import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PublicUsersSchema, type Bootstrap, type PublicUser } from '@purr/shared';
import { qk } from '../../app/queryKeys';
import { loadAppRoute, navigate } from '../../app/router';
import { api, ApiError } from '../../lib/api';
import { useLoginThemeStore } from '../theme/theme';
import { Mascot } from '../mascot/Mascot';
import type { MascotState } from '../mascot/mascotStore';
import { useTimeSlot } from '../wallpaper/useTimeSlot';
import { applyBootstrap } from './session';
import { playSound, primeAudio } from '../theme/sound';
import { LoginLoader } from './LoginLoader';

function errorCopy(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'wrong password — the cat is judging you.';
    if (err.status === 429) {
      const m = Math.max(1, Math.ceil((err.retryAfterSec ?? 900) / 60));
      return `too many tries. the cat needs a nap — try again in ${m} min.`;
    }
    if (err.code === 'NETWORK') return "connection's hissing — check your network and try again.";
  }
  return 'something hissed. try again?';
}

/** AUTH-01 / AUTH-04: cat picker → pre-theme → terminal password → themed loader. */
export function LoginScreen() {
  const qc = useQueryClient();
  const slot = useTimeSlot();
  const [picked, setPicked] = useState<PublicUser | null>(null);
  const [password, setPassword] = useState('');
  const [shake, setShake] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const users = useQuery({
    queryKey: qk.publicUsers,
    queryFn: async () => PublicUsersSchema.parse(await api.get('/auth/users')),
    // Show the cached cats instantly, but always refresh (names/themes change via seed).
    staleTime: 0,
  });

  const login = useMutation({
    mutationKey: ['auth', 'login'],
    mutationFn: (body: { username: string; password: string }) =>
      api.post<Bootstrap>('/auth/login', body),
    onSuccess: (raw) => {
      const session = applyBootstrap(qc, raw);
      qc.setQueryData(qk.bootstrap, session);
      document.documentElement.dataset.authed = '1';
      playSound('login'); // meow — only if this user has sound on
      navigate('/', { replace: true, viewTransition: true });
    },
    onError: () => {
      setShake((n) => n + 1);
      setPassword('');
      requestAnimationFrame(() => input.current?.focus());
    },
  });

  const choose = (u: PublicUser | null) => {
    setPicked(u);
    login.reset();
    setPassword('');
    // Pre-theme instantly to the picked user's theme (fonts start loading too).
    useLoginThemeStore.setState({ preview: u?.themeId ?? null });
    // Prefetch the app chunk while they type (AUTH-04 AC2).
    if (u) void loadAppRoute();
  };

  useEffect(() => {
    if (picked) requestAnimationFrame(() => input.current?.focus());
  }, [picked]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!picked || !password || login.isPending) return;
    primeAudio(); // inside the key/click gesture, so the meow after the request can play
    login.mutate({ username: picked.username, password });
  };

  const mascotState: MascotState = login.isPending ? 'loading' : login.isError ? 'hiss' : 'idle';
  const greeting =
    slot === 'morning'
      ? 'good morning'
      : slot === 'afternoon'
        ? 'good afternoon'
        : slot === 'evening'
          ? 'good evening'
          : "it's late";

  return (
    <main className="relative z-30 flex h-full flex-col items-center justify-center overflow-y-auto px-4 py-10">
      <h1 className="sr-only">purr request — log in</h1>
      <p className="mb-2 font-mono text-[13px] tracking-wide text-muted" aria-hidden="true">
        <span className="text-accent">🐾</span> purr request
      </p>
      <p className="mb-8 text-center font-display text-[22px] leading-7 font-semibold text-text md:text-[28px] md:leading-[34px]">
        {picked
          ? `${greeting}, ${picked.displayName.toLowerCase()}.`
          : `${greeting}. who's at the desk?`}
      </p>

      <ul
        className={`login-cats flex items-end justify-center gap-6 md:gap-12 ${picked ? 'login-cats-picked' : ''}`}
        aria-label="choose your account"
      >
        {(users.data ?? []).map((u) => {
          const away = Boolean(picked && picked.username !== u.username);
          return (
            <li
              key={u.username}
              className={`login-cat ${away ? 'login-cat-away' : ''}`}
              aria-hidden={away || undefined}
            >
              <button
                type="button"
                tabIndex={away ? -1 : undefined}
                onClick={() => choose(picked ? null : u)}
                aria-pressed={picked?.username === u.username}
                aria-label={
                  picked
                    ? `${u.displayName} selected — choose a different account`
                    : `log in as ${u.displayName}`
                }
                className="press group flex flex-col items-center gap-2 rounded-card p-3 focus-visible:outline-2"
              >
                <Mascot
                  kind={u.mascot}
                  state={picked ? mascotState : 'idle'}
                  size={picked ? 132 : 116}
                  liftOnHover={!picked}
                  trackCursor
                  {...(picked ? { style: { viewTransitionName: 'purr-mascot' } } : {})}
                />
                <span className="glass rounded-full px-3 py-1 font-mono text-[13px] text-text">
                  {u.displayName}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {users.isError && (
        <p className="mt-6 font-mono text-[13px] text-danger" role="alert">
          can&apos;t reach the server.{' '}
          <button className="underline" onClick={() => void users.refetch()}>
            retry
          </button>
        </p>
      )}

      {picked && (
        <form key="pw" onSubmit={submit} className="rise-in mt-8 w-full max-w-md">
          <div key={shake} className={`glass rounded-card px-4 py-3 ${shake ? 'shake' : ''}`}>
            <label htmlFor="pw" className="flex items-center gap-2 font-mono text-[15px] text-text">
              <span className="shrink-0 text-muted">
                password for <span className="text-accent">{picked.username}</span>:
              </span>
              <input
                ref={input}
                id="pw"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={login.isPending}
                aria-invalid={login.isError || undefined}
                aria-describedby={login.isError ? 'login-error' : undefined}
                className="term-input min-w-0 flex-1 bg-transparent font-mono tracking-[0.3em] text-accent outline-none placeholder:text-muted/60 focus-visible:shadow-none focus-visible:outline-none"
                placeholder="••••"
              />
            </label>
            <div className="mt-2 min-h-5 font-mono text-[13px]">
              {login.isPending ? (
                <LoginLoader />
              ) : login.isError ? (
                <p id="login-error" role="alert" className="text-danger">
                  {errorCopy(login.error)}
                </p>
              ) : (
                <p className="text-muted">
                  press <kbd className="rounded bg-chip px-1">enter</kbd> to log in
                </p>
              )}
            </div>
          </div>
          <div className="mt-4 flex justify-between font-mono text-[13px]">
            <button
              type="button"
              onClick={() => choose(null)}
              className="press min-h-11 rounded px-2 text-muted underline-offset-4 hover:text-text hover:underline"
            >
              ← not you?
            </button>
            <button
              type="submit"
              disabled={!password || login.isPending}
              className="press min-h-11 rounded-full bg-accent px-5 font-semibold text-on-accent disabled:opacity-50"
            >
              git push --login
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
