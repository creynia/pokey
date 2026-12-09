import { describe, expect, it } from 'vitest';
import { ROUTES, routeName } from '../../src/app/routes';
import { PRACTISE_ROUTE_PATTERNS, matchesPractiseRoute } from '../../src/content/routes';
import type { ParsedHash } from '../../src/app/router';

const at = (path: string): ParsedHash => ({ path, query: new URLSearchParams() });
const ctx = { lessonTitle: (id: string) => (id === 'welcome' ? 'Welcome' : undefined) };

describe('document titles per route', () => {
  it('every screen has a non-empty name except Home, which keeps the SEO title', () => {
    for (const r of ROUTES) {
      const path = r.pattern.replace(/:(\w+)/g, 'x');
      const name = routeName(at(path), ctx);
      if (r.pattern === '/') expect(name).toBeUndefined();
      else expect(name, r.pattern).toBeTruthy();
    }
  });
  it('an unknown lesson falls back to Learn; an unknown path is Not found', () => {
    expect(routeName(at('/learn/nope'), ctx)).toBe('Learn');
    expect(routeName(at('/learn/welcome'), ctx)).toContain('Welcome');
    expect(routeName(at('/nowhere'), ctx)).toBe('Not found');
  });
});

describe('route table', () => {
  it('registers the architecture routes, with the study route before the deck id', () => {
    const patterns = ROUTES.map((r) => r.pattern);
    for (const p of [
      '/practice/charts/:chartId',
      '/practice/cards/:deckId',
      '/play/history/:handId',
    ])
      expect(patterns).toContain(p);
    expect(patterns.indexOf('/practice/cards/study')).toBeLessThan(
      patterns.indexOf('/practice/cards/:deckId'),
    );
  });
  it('the content layer copy of the practise patterns is a subset of the app routes', () => {
    const app = new Set(ROUTES.map((r) => r.pattern));
    for (const p of PRACTISE_ROUTE_PATTERNS) expect(app.has(p), p).toBe(true);
    expect(matchesPractiseRoute('/practice/charts/some-chart')).toBe(true);
    expect(matchesPractiseRoute('/nope')).toBe(false);
  });
});
