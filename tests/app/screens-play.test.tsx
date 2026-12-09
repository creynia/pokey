// OWNER: integration WP (Play, hand history, replay). Add table tests here.
import { beforeEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';
import { resetAnnouncer } from '../../src/sim/ui/announcer';
import { mount } from './mount';

beforeEach(() => {
  document.body.innerHTML = '';
  resetAnnouncer();
});

describe('Play', () => {
  it('mounts the simulator placeholder', async () => {
    const { el } = await mount('#/play');
    expect(el.querySelector('[data-testid="simulator"]')).not.toBeNull();
  });
});

describe('Hand history', () => {
  it.each(['#/play/history', '#/play/history/42-1'])('%s renders one h1', async (h) => {
    const { el } = await mount(h);
    expect(el.querySelectorAll('h1').length).toBe(1);
    await act(() => undefined);
  });
});
