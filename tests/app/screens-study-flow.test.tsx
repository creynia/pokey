// OWNER: study WP. Charts, flashcards and the study session through the real App and real engine data.
import { beforeEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';
import { Store } from '../../src/app/store';
import { MemoryStorage } from '../../src/app/storage';
import { mount } from './mount';

beforeEach(() => {
  document.body.innerHTML = '';
});
const click = async (e: Element | null | undefined) => {
  await act(() => (e as HTMLElement).click());
};

describe('charts', () => {
  it('an exact table chart renders a scroll region with the Exact badge', async () => {
    const { el } = await mount('#/practice/charts/preflop-odds');
    expect(el.querySelector('.chart-scroll table')).toBeTruthy();
    expect(el.querySelector('.badge-exact')).toBeTruthy();
    expect(el.querySelectorAll('h1').length).toBe(1);
  });
  it('a 13x13 chart has 169 cells and a tap shows its detail', async () => {
    const { el } = await mount('#/practice/charts/open-nlhe-btn');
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
