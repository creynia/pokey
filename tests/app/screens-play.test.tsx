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
  it('mounts the simulator and deals the first hand', async () => {
    const { el } = await mount('#/play');
    expect(el.querySelector('[data-testid="simulator"]')).not.toBeNull();
    const deal = el.querySelector<HTMLButtonElement>('[data-action="next"]');
    expect(deal).not.toBeNull();
    await act(() => deal!.click());
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(el.querySelector('.sim-hero-cards')?.children.length).toBeGreaterThan(0);
  });

  it('a replay id that is not stored says so', async () => {
    const { el } = await mount('#/play?hand=1-1');
    expect(el.querySelector('[data-testid="replay-missing"]')).not.toBeNull();
  });
});

describe('Hand history', () => {
  it.each(['#/play/history', '#/play/history/42-1'])('%s renders one h1', async (h) => {
    const { el } = await mount(h);
    expect(el.querySelectorAll('h1').length).toBe(1);
    await act(() => undefined);
  });
});
