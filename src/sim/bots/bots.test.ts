import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '../engine/types';
import type { Decision } from './testkit';
import { playBots } from './testkit';
import { validateAction } from '../engine';
import { BOT_STYLE_IDS, mixedTable } from './index';
import type { BotStyleId } from './types';
import { measure } from './stats';

/** The big fuzz sizes run with SLOW_TESTS=1 (CI nightly); the default sizes keep `npm test` fast. */
const SLOW = !!process.env.SLOW_TESTS;
const ALL: BotStyleId[] = ['rock', 'station', 'tag', 'lag', 'maniac', 'tag'];

describe('legality and determinism', () => {
  for (const game of GAME_IDS) {
    it(`${game}: every option in every distribution is legal and sums to 1`, () => {
      const hands = SLOW
        ? game === 'nlhe'
          ? 2000
          : game === 'plo4'
            ? 400
            : 200
        : game === 'nlhe'
          ? 300
          : game === 'plo4'
            ? 60
            : 40;
      let n = 0;
      playBots(game, ALL, 7, hands, (d: Decision) => {
        const sum = d.dist.options.reduce((a, o) => a + o.p, 0);
        expect(sum).toBeCloseTo(1, 9);
        for (const o of d.dist.options) {
          expect(o.p).toBeGreaterThan(0);
          const act =
            o.to === undefined
              ? { seat: d.seat, type: o.type }
              : { seat: d.seat, type: o.type, to: o.to };
          const v = validateAction(d.hand, act);
          if (!v.ok)
            throw new Error(`${game} ${d.style} offered ${JSON.stringify(act)}: ${v.message}`);
        }
        n++;
      });
      expect(n).toBeGreaterThan(hands);
    }, 600000);
  }
  it('same seed gives the same table history', () => {
    const run = () => {
      const log: string[] = [];
      playBots('plo4', ALL, 99, 30, (d) =>
        log.push(`${d.seat}${d.action.type}${d.action.to ?? ''}`),
      );
      return log.join(' ');
    };
    expect(run()).toBe(run());
  }, 120000);
});

describe('mixed table', () => {
  it('is seeded and uses valid style ids', () => {
    expect(mixedTable(5, 5)).toEqual(mixedTable(5, 5));
    for (const s of mixedTable(11, 6)) expect(BOT_STYLE_IDS).toContain(s);
    expect(mixedTable(1, 3)).toHaveLength(3);
  });
});

describe('style statistics (all-bot tables through the real engine)', () => {
  it('NLHE: preflop looseness is ordered and each style behaves like itself', () => {
    const m = measure('nlhe', ALL, 11, SLOW ? 1500 : 1000);
    const s = (id: BotStyleId) => m.get(id)!;
    expect(s('maniac').vpip).toBeGreaterThan(s('lag').vpip);
    expect(s('lag').vpip).toBeGreaterThan(s('tag').vpip);
    expect(s('tag').vpip).toBeGreaterThan(s('rock').vpip);
    expect(s('rock').vpip).toBeLessThan(0.12);
    expect(s('tag').vpip).toBeGreaterThan(0.15);
    expect(s('tag').vpip).toBeLessThan(0.3);
    expect(s('maniac').vpip).toBeGreaterThan(0.45);
    expect(s('station').vpip).toBeGreaterThan(s('tag').vpip);
    expect(s('station').pfr).toBeLessThan(0.05);
    expect(s('maniac').pfr).toBeGreaterThan(s('lag').pfr);
    expect(s('lag').pfr).toBeGreaterThan(s('tag').pfr);
    // postflop: the station rarely folds, the maniac bets the most
    expect(s('station').foldToBet).toBeLessThan(0.3);
    expect(s('station').foldToBet).toBeLessThan(s('tag').foldToBet);
    expect(s('maniac').aggression).toBeGreaterThan(s('tag').aggression);
    expect(s('station').aggression).toBeLessThan(s('tag').aggression);
  }, 300000);
  it('PLO4: preflop looseness is ordered', () => {
    const m = measure('plo4', ALL, 5, SLOW ? 150 : 100);
    const v = (id: BotStyleId) => m.get(id)!.vpip;
    expect(v('maniac')).toBeGreaterThan(v('tag'));
    expect(v('lag')).toBeGreaterThan(v('rock'));
    expect(v('tag')).toBeGreaterThan(v('rock'));
    expect(m.get('station')!.pfr).toBeLessThan(0.1);
  }, 300000);
});
