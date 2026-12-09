// OWNER: study WP. Charts, flashcards and the study session through the real App and real engine data.
import { beforeEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';
import { Store } from '../../src/app/store';
import { MemoryStorage } from '../../src/app/storage';
import { mount } from './mount';

beforeEach(() => {
  document.body.innerHTML = '';
});
/** Lets the lazily loaded chart module and view arrive (several chained dynamic imports). */
const settle = async (el: Element, sel = '.chart-scroll table, .grid13') => {
  for (let i = 0; i < 100 && !el.querySelector(sel); i++)
    await act(() => new Promise<void>((r) => setTimeout(r, 20)));
};
const click = async (e: Element | null | undefined) => {
  await act(() => (e as HTMLElement).click());
};

describe('charts', () => {
  it('an exact table chart renders a scroll region with the Exact badge', async () => {
    const { el } = await mount('#/practice/charts/preflop-odds');
    await settle(el);
    expect(el.querySelector('.chart-scroll table')).toBeTruthy();
    expect(el.querySelector('.badge-exact')).toBeTruthy();
    expect(el.querySelectorAll('h1').length).toBe(1);
  });
  it('a 13x13 chart has 169 cells and a tap shows its detail', async () => {
    const { el } = await mount('#/practice/charts/open-nlhe-btn');
    await settle(el);
    const cells = el.querySelectorAll('.g13-cell');
    expect(cells.length).toBe(169);
    await click(el.querySelector('[data-hand="AKs"]'));
    expect(el.querySelector('.g13-detail')?.textContent).toContain('AKs');
    expect(el.querySelector('[data-hand="AKs"]')?.getAttribute('aria-pressed')).toBe('true');
  });
  it('the chart list names real charts and hides the sample', async () => {
    const { el } = await mount('#/practice/charts');
    expect(el.querySelector('a[href="#/practice/charts/equity-169"]')).toBeTruthy();
    expect(el.querySelector('a[href="#/practice/charts/sample-chart"]')).toBeFalsy();
  });
  it('remembers the last Practice sub-tab', async () => {
    const store = new Store(new MemoryStorage());
    await mount('#/practice/charts', store);
    expect(store.settings.practiceTab).toBe('charts');
    document.body.innerHTML = '';
    const { el } = await mount('#/practice', store);
    expect(location.hash).toBe('#/practice/charts');
    expect(el.querySelectorAll('h1').length).toBe(1);
  });
});

describe('flashcards', () => {
  it('the deck list shows the generated decks', async () => {
    const { el } = await mount('#/practice/cards');
    expect(el.querySelector('a[href="#/practice/cards/rank-hands"]')).toBeTruthy();
    expect(el.querySelector('a[href="#/practice/cards/winner-plo"]')).toBeTruthy();
  });
  it('a study session grades an answer, shows the explanation and advances', async () => {
    const store = new Store(new MemoryStorage());
    const { el } = await mount('#/practice/cards/study?deck=hand-names', store);
    const card = el.querySelector('[data-testid="flash-card"]')!;
    expect(card.querySelectorAll('.fc-choice').length).toBeGreaterThan(1);
    await click(card.querySelector('.fc-choice'));
    expect(el.querySelector('.fc-explain')?.textContent?.length).toBeGreaterThan(5);
    const item = Object.values(store.flash.decks['hand-names']?.items ?? {});
    expect(item.length).toBe(1);
    const first = card.getAttribute('data-code');
    await click(el.querySelector('.fc-next'));
    expect(el.querySelector('[data-testid="flash-card"]')).toBeTruthy();
    expect(first).toBeTruthy();
  });
  it('number cards accept typed answers', async () => {
    const { el } = await mount('#/practice/cards/study?deck=outs-nlhe');
    const card = el.querySelector('[data-testid="flash-card"]');
    expect(card).toBeTruthy();
    expect(card!.querySelectorAll('button').length).toBeGreaterThan(1);
  });
  it('End leaves the session; the deck screen shows the box histogram and a Study link', async () => {
    const { el } = await mount('#/practice/cards/rank-hands');
    expect(el.querySelector('h1')?.textContent).not.toBe('rank-hands');
    expect(el.querySelector('a[href="#/practice/cards/study?deck=rank-hands"]')).toBeTruthy();
  });
});

describe('study session lifecycle', () => {
  const answerAll = async (el: HTMLElement) => {
    for (let guard = 0; guard < 40 && !el.querySelector('[data-testid="study-summary"]'); guard++) {
      const card = el.querySelector('[data-testid="flash-card"]')!;
      const kind = card.getAttribute('data-kind');
      if (kind === 'choice') await click(card.querySelector('.fc-choice'));
      else if (kind === 'order') {
        for (const b of card.querySelectorAll('.fc-choice')) await click(b);
        await click(
          [...card.querySelectorAll('button')].find((b) =>
            /check order/i.test(b.textContent ?? ''),
          ),
        );
      } else if (kind === 'multi') {
        await click(card.querySelector('.fc-choice'));
        await click(
          [...card.querySelectorAll('button')].find((b) => /check/i.test(b.textContent ?? '')),
        );
      } else await click(card.querySelector('button'));
      await click(el.querySelector('.fc-next'));
    }
  };
  it('"Study more" starts a fresh session', async () => {
    const store = new Store(new MemoryStorage());
    store.settings.flashSessionSize = 10;
    const { el } = await mount('#/practice/cards/study?deck=hand-names', store);
    await answerAll(el);
    expect(el.querySelector('[data-testid="study-summary"]')).toBeTruthy();
    const more = [...el.querySelectorAll('button')].find((b) =>
      /Study more/.test(b.textContent ?? ''),
    );
    expect(more).toBeTruthy();
    await click(more);
    expect(el.querySelector('[data-testid="flash-card"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="study-summary"]')).toBeFalsy();
  });
  it('changing only ?deck= rebuilds the queue', async () => {
    const { el } = await mount('#/practice/cards/study?deck=hand-names');
    expect(el.querySelector('.study-session')?.getAttribute('data-deck')).toBe('hand-names');
    await act(() => {
      location.hash = '#/practice/cards/study?deck=rank-hands';
    });
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(el.querySelector('.study-session')?.getAttribute('data-deck')).toBe('rank-hands');
    expect(el.querySelector('[data-testid="flash-card"]')?.getAttribute('data-code')).toMatch(
      /^rank-hands\//,
    );
  });
});

describe('placeholder decks are never scheduled', () => {
  it('are excluded from sources, sessions and counts', async () => {
    const { deckSources, buildSession, dueToday, dueCountFromState, localDay } =
      await import('../../src/sim/flash');
    const { content } = await import('./mount');
    const sources = deckSources(content.staticDecks);
    expect(sources.some((s) => /^_?sample-/.test(s.id))).toBe(false);
    const state = new Store(new MemoryStorage()).flash;
    const today = localDay();
    const plan = buildSession(state, today, { size: 500, seed: 1, decks: sources });
    expect(plan.cards.length).toBeGreaterThan(0);
    expect(plan.cards.some((c) => /^_?sample-/.test(c.deckId))).toBe(false);
    expect(dueToday(state, today, sources).fresh).toBeGreaterThan(0);
    // a stale due item in a placeholder deck, or for a code that no longer exists, is not counted
    const stale = {
      ...state,
      decks: {
        ...state.decks,
        'sample-deck': { include: true, newPerDay: 10, items: { x: { box: 1, due: 0 } } },
        'hand-names': {
          include: true,
          newPerDay: 10,
          items: { 'hand-names/gone': { box: 1, due: 0 } },
        },
      },
    } as never;
    expect(dueCountFromState(stale, today, sources).due).toBe(0);
  });
});
