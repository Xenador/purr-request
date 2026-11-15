import {
  Component,
  lazy,
  Suspense,
  useLayoutEffect,
  useSyncExternalStore,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { storage } from '../lib/storage';
import { LoginScreen } from '../features/auth/LoginScreen';
import { ErrorScreen, NotFound } from '../features/shell/ErrorScreens';

/**
 * Tiny router for exactly three routes: `/` (app), `/login`, and 404 (D-025).
 * Replaces React Router (~30 KB gz) to keep the login bundle in budget.
 */

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('popstate', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('popstate', cb);
  };
}
const getPath = () => window.location.pathname;

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => unknown };

export function navigate(to: string, opts: { replace?: boolean; viewTransition?: boolean } = {}) {
  const apply = () => {
    if (opts.replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    listeners.forEach((l) => l());
  };
  const doc = document as ViewTransitionDoc;
  if (opts.viewTransition && doc.startViewTransition)
    doc.startViewTransition(() => flushSync(apply));
  else apply();
}

/** Prefetched from the login screen as soon as a cat is picked (AUTH-04 AC2). */
let AppRouteLoaded: ComponentType | undefined;
export const loadAppRoute = () =>
  import('../features/shell/AppRoute').then((m) => {
    AppRouteLoaded = m.AppRoute;
    return m;
  });
const LazyAppRoute = lazy(() => loadAppRoute().then((m) => ({ default: m.AppRoute })));

/** Render the app directly once prefetched, so a view transition captures the real DOM. */
function AppView() {
  const Loaded = AppRouteLoaded;
  if (Loaded) return <Loaded />;
  return (
    <Suspense fallback={null}>
      <LazyAppRoute />
    </Suspense>
  );
}

function Redirect({ to }: { to: string }) {
  useLayoutEffect(() => navigate(to, { replace: true }), [to]);
  return null;
}

function Routes() {
  const path = useSyncExternalStore(subscribe, getPath, () => '/');
  const authed = Boolean(storage.getAuthedUser());
  if (path === '/')
    return authed ? <AppView /> : <Redirect to={`/login${window.location.search}`} />;
  if (path === '/login') return authed ? <Redirect to="/" /> : <LoginScreen />;
  // No sign-up exists: /signup, /register… all land here (AUTH-01 AC4).
  return <NotFound />;
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state = { error: undefined as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override componentDidCatch(error: unknown) {
    if (import.meta.env.DEV) console.error(error);
  }
  override render() {
    return this.state.error !== undefined ? <ErrorScreen /> : this.props.children;
  }
}

export function Router() {
  return (
    <ErrorBoundary>
      <Routes />
    </ErrorBoundary>
  );
}

export function Link({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={onClick} className={className}>
      {children}
    </a>
  );
}
