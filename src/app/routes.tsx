import type { VNode } from 'preact';
import { matchPath } from './router';
import type { ParsedHash } from './router';
import { NotFound } from './screens/NotFound';
import {
  About,
  Cards,
  ChartScreen,
  Charts,
  DeckScreen,
  Glossary,
  HandReplayScreen,
  History,
  Home,
  Learn,
  LessonView,
  More,
  Play,
  Practice,
  Settings,
  Sources,
  Study,
} from '#screens';

type Render = (p: Record<string, string>, r: ParsedHash) => VNode;
/** What a route name can look up in the loaded content. */
export interface NameContext {
  lessonTitle(id: string): string | undefined;
}
/** The screen's name for the document title; undefined keeps the SEO title (Home). */
type Name = (p: Record<string, string>, c: NameContext) => string | undefined;

/**
 * Every route of architecture.md §3.2, pre-registered so later WPs replace screens, not this
 * table. The router returns the first match: `/practice/cards/study` goes before `:deckId`.
 */
export const ROUTES: { pattern: string; render: Render; name: Name }[] = [
  { pattern: '/', render: () => <Home />, name: () => undefined },
  { pattern: '/practice', render: () => <Practice />, name: () => 'Practice' },
  { pattern: '/learn', render: () => <Learn />, name: () => 'Learn' },
  {
    pattern: '/learn/:lessonId',
    render: (p) => <LessonView id={p.lessonId!} />,
    name: (p, c) =>
      c.lessonTitle(p.lessonId!) ? `${c.lessonTitle(p.lessonId!)} · Learn` : 'Learn',
  },
  { pattern: '/practice/charts', render: () => <Charts />, name: () => 'Charts' },
  {
    pattern: '/practice/charts/:chartId',
    render: (p, r) => <ChartScreen id={p.chartId!} query={r.query} />,
    name: () => 'Chart',
  },
  { pattern: '/practice/cards', render: () => <Cards />, name: () => 'Flashcards' },
  {
    pattern: '/practice/cards/study',
    render: (_p, r) => <Study query={r.query} />,
    name: () => 'Study',
  },
  {
    pattern: '/practice/cards/:deckId',
    render: (p) => <DeckScreen id={p.deckId!} />,
    name: () => 'Deck',
  },
  { pattern: '/play', render: (_p, r) => <Play query={r.query} />, name: () => 'Play' },
  { pattern: '/play/history', render: () => <History />, name: () => 'Hand history' },
  {
    pattern: '/play/history/:handId',
    render: (p) => <HandReplayScreen id={p.handId!} />,
    name: () => 'Hand replay',
  },
  { pattern: '/glossary', render: (_p, r) => <Glossary query={r.query} />, name: () => 'Glossary' },
  { pattern: '/settings', render: () => <Settings />, name: () => 'Settings' },
  { pattern: '/sources', render: () => <Sources />, name: () => 'Sources' },
  { pattern: '/about', render: () => <About />, name: () => 'About' },
  { pattern: '/more', render: () => <More />, name: () => 'More' },
];

export function renderRoute(route: ParsedHash): VNode {
  for (const r of ROUTES) {
    const params = matchPath(r.pattern, route.path);
    if (params) return r.render(params, route);
  }
  return <NotFound />;
}

/**
 * The screen name for the document title ("Charts · pokey"), or undefined on Home, which keeps
 * the SEO title. Unknown paths name the not-found screen.
 */
export function routeName(route: ParsedHash, c: NameContext): string | undefined {
  for (const r of ROUTES) {
    const params = matchPath(r.pattern, route.path);
    if (params) return r.name(params, c);
  }
  return 'Not found';
}
