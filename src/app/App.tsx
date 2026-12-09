// Direct module imports, never the '../sim' barrel: the barrel would pull the simulator into
// the Home route's first paint (I095).
import { Say } from '../sim/ui/announcer';
import { useEffect, useReducer, useRef } from 'preact/hooks';
import { pagePath, trackPage } from './analytics';
import { ErrorBoundary, ErrorToast } from './components/ErrorBoundary';
import { Shell } from './components/Shell';
import { useProvidedContent, useStore } from './context';
import { useRouteContent } from './lazy';
import { consumeFreshNav, useRoute } from './router';
import { renderRoute, routeName } from './routes';
import { applyTheme, onReducedMotionChange } from './theme';

const SCROLL_KEY = 'pokey:scroll';

function readScroll(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}
function writeScroll(hash: string, y: number) {
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ ...readScroll(), [hash]: y }));
  } catch {
    /* ignore */
  }
}

/** The SEO title from index.html: Home keeps it. */
const HOME_TITLE = typeof document === 'undefined' ? '' : document.title;

export function App() {
  const route = useRoute();
  const store = useStore();
  // Only lesson pages are titled from content, so only they pull the bundle in.
  const content = useRouteContent(useProvidedContent(), route.path.startsWith('/learn/'));
  const { theme, pacing, reduceMotion, fourColorDeck } = store.settings;
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [epoch, remount] = useReducer((n: number) => n + 1, 0);
  useEffect(() => applyTheme(store.settings), [theme, pacing, reduceMotion, fourColorDeck]);
  // OS reduced-motion preference can change while the app is open.
  useEffect(
    () =>
      onReducedMotionChange(() => {
        applyTheme(store.settings);
        rerender(0);
      }),
    [store],
  );
  // The document title names the screen, so tabs, history and screen readers can tell pages apart.
  // Runs before the page view, which records document.title.
  useEffect(() => {
    const name = routeName(route, {
      lessonTitle: (id) => content?.lessons.find((l) => l.id === id)?.title,
    });
    document.title = name ? `${name} · pokey` : HOME_TITLE;
  }, [route.path, content]);
  // Route class on <html> so CSS can scope behaviour (overscroll) to the Play table only.
  useEffect(() => {
    document.documentElement.dataset.route = route.path.split('/')[1] || 'home';
    return () => {
      delete document.documentElement.dataset.route;
    };
  }, [route.path]);
  // One anonymous page view per route (path only; query strings are dropped).
  useEffect(() => trackPage(pagePath(location.pathname, route.path)), [route.path]);
  // Move focus to the page after a route change (not on first load).
  const firstRoute = useRef(true);
  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [route.path]);

  // Remember scroll per hash; top on new navigation, restore on back/forward into a lesson.
  useEffect(() => {
    const hash = route.hash;
    const fresh = consumeFreshNav();
    const saved = readScroll()[hash];
    const y = !fresh && route.path.startsWith('/learn/') && saved ? saved : 0;
    if (route.query.get('term') === null) window.scrollTo?.(0, y);
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => writeScroll(hash, window.scrollY));
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, [route.hash]);

  return (
    <Shell
      path={route.path}
      toast={<ErrorToast route={route.path} />}
      banner={
        store.persistent ? undefined : (
          <p class="banner">
            <Say
              text="Progress will not be saved in this copy. Use Settings, then Export, to keep it."
              dedupeKey="banner"
            />
            Progress will not be saved in this copy. Use Settings, then Export, to keep it.
          </p>
        )
      }
    >
      <ErrorBoundary
        key={`${route.path}:${epoch}`}
        route={route.path}
        onReset={() => {
          // Only the table snapshot (its chips go back to the bankroll); lessons, cards and
          // settings stay.
          store.discardTable();
          remount(0);
        }}
      >
        {renderRoute(route)}
      </ErrorBoundary>
    </Shell>
  );
}
