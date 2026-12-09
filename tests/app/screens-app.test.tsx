// OWNER: app WP. Home dashboard, Learn filter, Settings (bots, bankroll, data).
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/preact';
import { btn, content, mount } from './mount';
import { MemoryStorage, emptyPlayStats } from '../../src/app/storage';
import { Store } from '../../src/app/store';
import {
  dueSummary,
  isBusted,
  localDay,
  money,
  quickPlayAction,
  quickPlayLine,
} from '../../src/app/dashboard';
import { resetAnnouncer } from '../../src/sim/ui/announcer';

beforeEach(() => {
  document.body.innerHTML = '';
  resetAnnouncer();
});

const fresh = () => new Store(new MemoryStorage(), 0);

describe('dashboard helpers', () => {
  it('money prints whole dollars without cents and keeps the sign', () => {
    expect(money(100_000)).toBe('$1,000');
    expect(money(18_750)).toBe('$187.50');
    expect(money(-5)).toBe('-$0.05');
  });
  it('localDay is the device-local day number', () => {
    const noonUtc = Date.UTC(2026, 11, 9, 12);
    expect(localDay(noonUtc, 0)).toBe(Math.floor(noonUtc / 86_400_000));
    // 23:30 UTC is already the next day in UTC+1 (offset -60)
    const late = Date.UTC(2026, 11, 9, 23, 30);
    expect(localDay(late, -60)).toBe(localDay(late, 0) + 1);
  });
  it('dueSummary counts due items, today allowance, and lapsed streaks', () => {
    const s = fresh();
    const flash = structuredClone(s.flash);
    flash.decks['d1'] = {
      include: true,
      newPerDay: 4,
      items: {
        a: { box: 2, due: 10, seen: 1, lapses: 0, last: 9 },
        b: { box: 2, due: 11, seen: 1, lapses: 0, last: 9 },
      },
    };
    flash.decks['d2'] = {
      include: false,
      newPerDay: 10,
      items: { c: { box: 1, due: 0, seen: 1, lapses: 0, last: 0 } },
    };
    flash.today = { day: 10, newShown: { d1: 1 }, reviewed: 0 };
    flash.streak = { current: 3, best: 5, lastDay: 9 };
    const r = dueSummary(flash, null, 10);
    expect(r).toMatchObject({ due: 1, fresh: 3, streak: 3 });
    expect(dueSummary(flash, null, 12).streak).toBe(0);
    // a new day resets today's shown count
    expect(dueSummary(flash, null, 11).fresh).toBe(4);
  });
  it('bust follows R12 and the quick-play line names game, stakes and bankroll', () => {
    const p = fresh().play;
    expect(isBusted(p, 'nlhe', '0.5/1')).toBe(false);
    expect(isBusted({ ...p, bankrollCents: { nlhe: 1999 } }, 'nlhe', '0.5/1')).toBe(true);
    expect(quickPlayLine(p, 'plo4', '0.5/1')).toContain('$1,000');
    // a stack of at least one big blind at the table is never busted
    expect(isBusted({ ...p, bankrollCents: { nlhe: 0 } }, 'nlhe', '0.5/1', 100)).toBe(false);
    const broke = { ...p, bankrollCents: { nlhe: 0 } };
    expect(quickPlayAction(broke, 'nlhe', '0.5/1')).toEqual({
      label: 'Busted: reset bankroll',
      to: '/settings',
    });
    const rich = { ...p, bankrollCents: { nlhe: 50_000 } };
    expect(quickPlayAction(rich, 'nlhe', '0.5/1', 50).label).toBe('Rebuy to play');
    expect(quickPlayAction(rich, 'nlhe', '0.5/1').label).toBe('Play a hand');
  });
});

describe('Home', () => {
  it('shows the dashboard sections and the picker writes settings.game', async () => {
    const { el, store } = await mount('#/');
    for (const label of ['Game', 'Continue learning', 'Cards due today', 'Quick play', 'Charts'])
      expect(
        el.querySelector(`section[aria-label="${label}"], section[aria-label="Start learning"]`),
      ).not.toBeNull();
    await act(() => btn(el, 'PLO5').click());
    expect(store.settings.game).toBe('plo5');
    expect(btn(el, 'PLO5').getAttribute('aria-pressed')).toBe('true');
  });
  it('Hi-Lo opens a two-choice row for PLO8 and Big O', async () => {
    const { el, store } = await mount('#/');
    await act(() => btn(el, 'Hi-Lo').click());
    expect(store.settings.game).toBe('plo8');
    const group = el.querySelector('[aria-label="Hi-Lo game"]')!;
    expect(group.querySelectorAll('button')).toHaveLength(2);
    await act(() => group.querySelectorAll('button')[1]!.click());
    expect(store.settings.game).toBe('plo5-8');
  });
  it('quick play says busted (reset the bankroll) when the bankroll is gone, and recent charts link to their screens', async () => {
    const store = fresh();
    store.setPlay({ bankrollCents: { nlhe: 0 }, stats: {} });
    store.noteChart('sample-chart');
    const { el } = await mount('#/', store);
    await waitFor(() =>
      expect(el.querySelector('section[aria-label="Quick play"] a')?.textContent).toBe(
        'Busted: reset bankroll',
      ),
    );
    expect(el.querySelector('a[href="#/practice/charts/sample-chart"]')).not.toBeNull();
  });
  it('continues at the first unfinished lesson', async () => {
    const store = fresh();
    const first = content.lessons[0]!;
    store.completeLesson(first.id);
    const { el } = await mount('#/', store);
    const next = content.lessons[1];
    if (next)
      await waitFor(() =>
        expect(el.querySelector(`a.btn-big[href="#/learn/${next.id}"]`)).not.toBeNull(),
      );
  });
});

describe('Learn filter', () => {
  it('chips filter chapters by game; "both" chapters always show', async () => {
    const { el } = await mount('#/learn');
    const chips = el.querySelectorAll('[aria-label="Filter by game"] button');
    expect(chips).toHaveLength(3);
    await act(() => (chips[1] as HTMLElement).click());
    expect(chips[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelectorAll('section.chapter').length).toBeGreaterThan(0);
  });
});

describe('Settings', () => {
  it('shows per-seat styles only for the custom preset and saves them', async () => {
    const { el, store } = await mount('#/settings');
    expect(el.textContent).not.toContain('Seat 1 style');
    await act(() => store.updateSettings({ botPreset: 'custom' }));
    const sel = el.querySelector<HTMLSelectElement>('select#seat-2')!;
    await act(() => {
      sel.value = 'maniac';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(store.settings.bots[2]).toBe('maniac');
    expect(store.settings.bots).toHaveLength(5);
  });
  it('resets a bankroll, counting the reset, only after a confirm', async () => {
    const store = fresh();
    store.setPlay({
      bankrollCents: { nlhe: 500 },
      stats: { nlhe: { ...emptyPlayStats(), rebuys: 2 } },
    });
    const { el } = await mount('#/settings', store);
    expect(el.querySelector('[data-testid="bankroll-amount"]')?.textContent).toBe('$5');
    await act(() => btn(el, 'Reset bankroll').click());
    expect(store.play.bankrollCents.nlhe).toBe(500);
    await act(() => btn(el, 'Yes, reset').click());
    expect(store.play.bankrollCents.nlhe).toBe(100_000);
    expect(store.play.stats.nlhe?.resets).toBe(1);
    expect(store.play.stats.nlhe?.rebuys).toBe(2);
  });
  it('export, then import asks for a confirm with a summary before replacing', async () => {
    const store = fresh();
    store.completeLesson('x');
    const { el } = await mount('#/settings', store);
    await act(() => btn(el, 'Export').click());
    const ta = el.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(ta.value.startsWith('pokey1:')).toBe(true);
    store.reset();
    await act(() => btn(el, 'Import').click());
    const confirm = el.querySelector('[data-testid="import-confirm"]')!;
    expect(confirm.textContent).toMatch(/1 lesson done/);
    expect(store.status('x')).toBe('new');
    await act(() => btn(el, 'Yes, replace').click());
    expect(store.status('x')).toBe('done');
  });
  it('rejects a bad code and offers both resets', async () => {
    const { el } = await mount('#/settings');
    const ta = el.querySelector<HTMLTextAreaElement>('textarea')!;
    await act(() => {
      ta.value = 'nope';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(() => btn(el, 'Import').click());
    expect(el.querySelector('[data-testid="settings-msg"]')?.textContent).toContain('not valid');
    expect(btn(el, 'Reset progress')).toBeTruthy();
    expect(btn(el, 'Reset everything')).toBeTruthy();
    expect(btn(el, 'Check for updates')).toBeTruthy();
  });
});

describe('Lesson deck block', () => {
  it('embeds ungraded sample cards with a reveal, and links to the study session', async () => {
    const withDeck = content.lessons.find((l) =>
      l.blocks.some((b) => b.kind === 'deck' && b.deck.embed),
    );
    if (!withDeck) return;
    const { el, store } = await mount(`#/learn/${withDeck.id}`);
    // generated decks load their module after the lesson has painted
    for (let i = 0; i < 100 && !el.querySelector('[data-testid="deck-sample"]'); i++)
      await act(() => new Promise<void>((r) => setTimeout(r, 20)));
    const samples = el.querySelectorAll('[data-testid="deck-sample"]');
    expect(samples.length).toBeGreaterThan(0);
    const before = JSON.stringify(store.flash);
    await act(() => btn(el, 'Show answer').click());
    expect(el.querySelector('.deck-answer')).not.toBeNull();
    expect(JSON.stringify(store.flash)).toBe(before); // never stored
    expect(el.querySelector('a[href^="#/practice/cards/study?deck="]')?.textContent).toMatch(
      /\(\d+ due\)/,
    );
  });
});
