// OWNER: study WP (Charts, chart detail, Flashcards, deck detail, Study session).
import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from './mount';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('Practice study screens', () => {
  it.each([
    '#/practice/charts',
    '#/practice/charts/sample-chart',
    '#/practice/cards',
    '#/practice/cards/sample-deck',
    '#/practice/cards/study',
  ])('%s renders one h1 inside main', async (h) => {
    const { el } = await mount(h);
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('main#main')).toBeTruthy();
  });
  it('chart and deck detail headings show the registry title, not the raw id', async () => {
    const chart = await mount('#/practice/charts/sample-chart');
    expect(chart.el.querySelector('h1')?.textContent).not.toBe('sample-chart');
    document.body.innerHTML = '';
    const deck = await mount('#/practice/cards/sample-deck');
    expect(deck.el.querySelector('h1')?.textContent).not.toBe('sample-deck');
  });
});
