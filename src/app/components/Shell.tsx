import type { ComponentChildren } from 'preact';
import { UpdateToast } from '../../pwa/UpdateToast';
import { Link } from './Link';

/** U15: Home · Learn · Practice (Charts | Flashcards) · Play · More. Text glyphs carry VS15. */
const VS = '\uFE0E';
export const TABS = [
  { to: '/', label: 'Home', icon: `⌂${VS}`, match: (p: string) => p === '/' },
  { to: '/learn', label: 'Learn', icon: `♠${VS}`, match: (p: string) => p.startsWith('/learn') },
  {
    to: '/practice',
    label: 'Practice',
    icon: `▦${VS}`,
    match: (p: string) => p.startsWith('/practice'),
  },
  { to: '/play', label: 'Play', icon: `♣${VS}`, match: (p: string) => p.startsWith('/play') },
  {
    to: '/more',
    label: 'More',
    icon: `≡${VS}`,
    match: (p: string) => /^\/(more|glossary|settings|sources|about)/.test(p),
  },
];

export function Shell(props: {
  path: string;
  banner?: ComponentChildren;
  /** Extra top-bar notice (error toast); lives in the top bar row like UpdateToast. */
  toast?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <div class="shell">
      <a
        class="skip-link"
        href="#main"
        onClick={(e) => {
          // Hash routing: keep the route, just move focus to the content.
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <header class="topbar">
        <Link to="/" class="brand">
          pokey
        </Link>
        <nav class="topnav" aria-label="Main">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} aria-current={t.match(props.path) ? 'page' : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        <UpdateToast />
        {props.toast}
      </header>
      {props.banner}
      <main id="main" tabIndex={-1}>
        {props.children}
      </main>
      <nav class="tabbar" aria-label="Tabs">
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} aria-current={t.match(props.path) ? 'page' : undefined}>
            <span class="tab-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
