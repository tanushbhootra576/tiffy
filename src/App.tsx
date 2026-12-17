import { useEffect, useRef, useState } from 'react';
import { AppBar } from './components/AppBar';
import { Icon } from './components/Icon';
import { StudentTabs } from './components/StudentTabs';
import { useStore } from './lib/store';
import { useInstallPrompt } from './lib/install';
import { CAMPUS_NAME } from './lib/seed';
import { StudentHome } from './screens/student/StudentHome';
import { WindowOrder } from './screens/student/WindowOrder';
import { Pass } from './screens/student/Pass';
import { Orders } from './screens/student/Orders';
import { Onboarding } from './screens/student/Onboarding';
import { MessPulse } from './screens/student/MessPulse';
import { Discover, RestaurantMenu } from './screens/student/Discover';
import { Cart } from './screens/student/Cart';
import { Instamart } from './screens/student/Instamart';
import { Assistant } from './screens/student/Assistant';
import { Profile } from './screens/student/Profile';
import { Ops, type OpsTab } from './screens/ops/Ops';
import { Restaurant } from './screens/restaurant/Restaurant';

function readPath(): string {
  const raw = window.location.hash.replace(/^#/, '').split('?')[0];
  if (!raw || raw === '/') return '/student';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

function titleFor(path: string): string {
  const base = 'Tiffy — Your Campus. Your Food. Smarter. (concept demo)';
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'student') {
    if (parts[1] === 'window') return `Smart Meal Window · Tiffy (concept demo)`;
    if (parts[1] === 'pass') return `CampusDrop pass · Tiffy (concept demo)`;
    if (parts[1] === 'orders') return `Your orders · Tiffy (concept demo)`;
    if (parts[1] === 'mess') return `Mess Pulse · Tiffy (concept demo)`;
    if (parts[1] === 'discover') return `Discover food · Tiffy (concept demo)`;
    if (parts[1] === 'cart') return `Your cart · Tiffy (concept demo)`;
    if (parts[1] === 'instamart') return `Instamart · Tiffy (concept demo)`;
    if (parts[1] === 'assistant') return `Tiffy AI assistant · Tiffy (concept demo)`;
    if (parts[1] === 'profile') return `Profile & preferences · Tiffy (concept demo)`;
    if (parts.length === 1) return `Student home · Tiffy (concept demo)`;
  }
  if (parts[0] === 'ops') {
    if (parts[1] === 'waves') return `Waves & handoff · Campus admin · Tiffy (concept demo)`;
    if (parts[1] === 'closeout') return `Closeout & Menu Lab · Campus admin · Tiffy (concept demo)`;
    if (parts[1] === 'admin') return `Admin & reports · Tiffy (concept demo)`;
    if (!parts[1] || parts[1] === 'board') return `Live board · Campus admin · Tiffy (concept demo)`;
  }
  if (parts[0] === 'restaurant' && parts.length === 1) return `Kitchen console · Tiffy (concept demo)`;
  return base;
}

function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div
      className="pointer-events-none fixed right-5 bottom-5 z-[90] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2 max-sm:right-4 max-sm:bottom-[calc(16px+env(safe-area-inset-bottom))] max-sm:left-4 max-sm:w-auto"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex animate-[toast-in_0.22s_ease_both] items-start gap-[9px] rounded-xl border border-white/10 py-3 pr-2.5 pl-3.5 text-[13px] leading-[1.45] text-white shadow-[0_18px_36px_-14px_rgba(8,18,16,0.65)] ${
            t.tone === 'error' ? 'bg-[#5f1f33]' : 'bg-ink'
          }`}
          role={t.tone === 'error' ? 'alert' : 'status'}
        >
          <span
            className={`mt-[5px] h-2 w-2 flex-none rounded-full ${
              t.tone === 'error' ? 'bg-[#ffb3c4]' : t.tone === 'ok' ? 'bg-[#4ade80]' : 'bg-accent'
            }`}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1">{t.message}</span>
          <button
            type="button"
            className="grid h-6 w-6 flex-none cursor-pointer place-items-center rounded-full text-white/75 hover:bg-white/14 hover:text-white"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
          >
            <Icon name="x" size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}

function NotFound() {
  return (
    <div className="page mx-auto max-w-[900px]">
      <div className="card">
        <p className="overline">404 · off the menu</p>
        <h1>That screen is not on today&apos;s menu.</h1>
        <p className="muted mt-2.5 mb-4">The link may be old, or the address has a typo.</p>
        <a className="btn btn-primary" href="#/student">Back to the student home</a>
      </div>
    </div>
  );
}

function screenFor(path: string) {
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'student') {
    if (parts.length === 1) return <StudentHome />;
    if (parts[1] === 'window' && parts[2]) return <WindowOrder windowId={decodeURIComponent(parts[2])} />;
    if (parts[1] === 'pass' && parts[2] && parts.length === 3) return <Pass orderId={decodeURIComponent(parts[2])} />;
    if (parts[1] === 'orders' && parts.length === 2) return <Orders />;
    if (parts[1] === 'mess' && parts.length === 2) return <MessPulse />;
    if (parts[1] === 'discover' && parts.length === 2) return <Discover />;
    if (parts[1] === 'discover' && parts[2] && parts.length === 3) return <RestaurantMenu restaurantId={decodeURIComponent(parts[2])} />;
    if (parts[1] === 'cart' && parts.length === 2) return <Cart mode="food" />;
    if (parts[1] === 'instamart' && parts.length === 2) return <Instamart />;
    if (parts[1] === 'instamart' && parts[2] === 'cart' && parts.length === 3) return <Cart mode="instamart" />;
    if (parts[1] === 'assistant' && parts.length === 2) return <Assistant />;
    if (parts[1] === 'profile' && parts.length === 2) return <Profile />;
    return <NotFound />;
  }
  if (parts[0] === 'ops') {
    const tab: OpsTab = parts[1] === 'waves' ? 'waves' : parts[1] === 'closeout' ? 'closeout' : parts[1] === 'admin' ? 'admin' : 'board';
    if (parts.length > 2 || (parts[1] && !['waves', 'closeout', 'board', 'admin'].includes(parts[1]))) return <NotFound />;
    return <Ops tab={tab} />;
  }
  if (parts[0] === 'restaurant' && parts.length === 1) return <Restaurant />;
  return <NotFound />;
}

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

export function App() {
  const { state, dispatch, toast } = useStore();
  const { available: canInstall, install } = useInstallPrompt();
  const [path, setPath] = useState<string>(() => readPath());
  const firstRender = useRef(true);
  const isStudentPath = path.startsWith('/student');
  const needsOnboarding = isStudentPath && !state.onboarded;

  useEffect(() => {
    const onHash = () => setPath(readPath());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = titleFor(path);
    window.scrollTo(0, 0);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Move keyboard and screen-reader focus to the new screen after client-side navigation.
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [path]);

  function resetDemo() {
    dispatch({ type: 'reset' });
    toast('Demo reset. The campus clock is back at Tue 15 Dec, 11:36 am.', 'info');
    if (path !== '/student') window.location.hash = '/student';
  }

  return (
    <>
      <a
        className={`fixed top-2 left-2 z-[200] -translate-y-[220%] rounded-lg bg-ink px-3.5 py-2.5 text-[13px] font-semibold text-white no-underline focus:translate-y-0 ${FOCUS_RING}`}
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <AppBar path={path} />
      <main
        id="main"
        className={`mx-auto min-h-[62vh] max-w-[1240px] px-6 pt-7 pb-2 focus:outline-none max-sm:px-4 max-sm:pt-5 ${
          isStudentPath && !needsOnboarding ? 'max-[840px]:pb-[86px]' : ''
        }`}
        tabIndex={-1}
      >
        <div key={path}>{needsOnboarding ? <Onboarding /> : screenFor(path)}</div>
      </main>
      <footer className={`mt-[30px] border-t border-line px-6 pt-[22px] pb-[calc(34px+env(safe-area-inset-bottom))] max-sm:px-4 ${
        isStudentPath && !needsOnboarding ? 'max-[840px]:pb-[calc(90px+env(safe-area-inset-bottom))]' : ''
      }`}>
        <div className="mx-auto flex max-w-[1192px] flex-wrap items-start justify-between gap-x-6 gap-y-4 text-[12.5px] leading-[1.55] text-ink-soft">
          <div className="max-w-[680px]">
            <p>
              <b className="text-ink">Tiffy — Your Campus. Your Food. Smarter.</b> Concept demo, not affiliated with or endorsed by Swiggy.
              Forecasts, orders, payments and Swiggy Food / Instamart MCP calls are simulated in this browser — nothing leaves your device.
            </p>
            <p className="mt-1 text-ink-faint">Scenario campus: {CAMPUS_NAME} · demo day Tuesday, 15 December 2026.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canInstall ? (
              <button
                type="button"
                className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-ink bg-ink px-[13px] text-[12.5px] font-semibold whitespace-nowrap text-white hover:bg-[#3a3a3a]"
                onClick={async () => {
                  const outcome = await install();
                  if (outcome === 'accepted') toast('Tiffy installed. Open it any time from your home screen or app list.', 'ok');
                }}
              >
                Install app
              </button>
            ) : null}
            <button
              type="button"
              className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-line-strong bg-surface px-[13px] text-[12.5px] font-semibold whitespace-nowrap text-ink hover:border-ink hover:bg-white"
              onClick={resetDemo}
            >
              Reset demo data
            </button>
          </div>
        </div>
      </footer>
      {isStudentPath && !needsOnboarding ? <StudentTabs path={path} /> : null}
      <Toasts />
    </>
  );
}
