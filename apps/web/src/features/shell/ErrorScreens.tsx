import { Link } from '../../app/router';
import { THEME_MASCOT } from '@purr/shared';
import { Mascot } from '../mascot/Mascot';
import { storage } from '../../lib/storage';

function Frame({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  const mascot = THEME_MASCOT[storage.getTheme() ?? 'void'];
  return (
    <main className="relative z-30 flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="glass flex max-w-md flex-col items-center gap-3 rounded-card px-6 py-8">
        <Mascot kind={mascot} state="swat" size={96} />
        <h1 className="font-display text-[22px] font-semibold text-text">{title}</h1>
        <p className="font-mono text-[13px] text-muted">{body}</p>
        {children}
      </div>
    </main>
  );
}

/** 404 — the mascot knocks a glass off the table (design.md §6.9). Also /signup (AUTH-01 AC4). */
export function NotFound() {
  return (
    <Frame
      title="404 — this page got knocked off the table."
      body="nothing lives here. not even a sign-up form."
    >
      <Link
        to="/"
        className="press mt-2 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-mono text-[13px] font-semibold text-on-accent"
      >
        cd ~
      </Link>
    </Frame>
  );
}

/** Shown by the top-level error boundary. The cache and mutation queue are kept (architecture.md §10). */
export function ErrorScreen() {
  return (
    <Frame title="something hissed." body="we've kept your changes locally.">
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="press mt-2 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-mono text-[13px] font-semibold text-on-accent"
      >
        reload
      </button>
    </Frame>
  );
}
