// Performance budgets (simulator.md 8): Node timings with a 4x margin for slow or shared CI
// machines; the phone budget is the spec's 5x of the unscaled numbers (measured in the e2e).
import { describe, expect, it } from 'vitest';
import { parseCards } from '../engine/cards';
import { adviceGen } from './advice';
import { adviceReq, mockPolicy, scenario } from './advice.testkit';
import { computeEquity } from './equity';
import { allHoldemCombos } from './testkit';
import type { Advice } from './types';

const MARGIN = 4;

function ms(f: () => void): number {
  const t = performance.now();
  f();
  return performance.now() - t;
}

describe('performance budgets', () => {
  it('Hold em flop vs one full range, exact: <= 250 ms', () => {
    computeEquity({
      game: 'nlhe',
      hero: parseCards('As Kh'),
      board: parseCards('Qd 7c 2s'),
      opponents: [allHoldemCombos()],
      seed: 1,
    });
    const t = ms(() => {
      const r = computeEquity({
        game: 'nlhe',
        hero: parseCards('As Kh'),
        board: parseCards('Qd 7c 2s'),
        opponents: [allHoldemCombos()],
        seed: 1,
      });
      expect(r.method).toBe('exact');
    });
    expect(t).toBeLessThan(250 * MARGIN);
  });
  it('PLO4 river vs 2,000 particles, exact over the sample: <= 30 ms', () => {
    // 2,000 distinct holdings from the 43 unseen cards, deterministic
    const deck = Array.from({ length: 52 }, (_, i) => i);
    const hero = parseCards('As Kh Qd Jc');
    const board = parseCards('2s 7c 9h Td 3c');
    const free = deck.filter((c) => !hero.includes(c) && !board.includes(c));
    let s = 7;
    const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    const cards = new Uint8Array(2000 * 4);
    for (let m = 0; m < 2000; m++) {
      const pool = free.slice();
      for (let j = 0; j < 4; j++) {
        const r = j + Math.floor(rnd() * (pool.length - j));
        [pool[j], pool[r]] = [pool[r]!, pool[j]!];
        cards[m * 4 + j] = pool[j]!;
      }
    }
    const range = {
      kind: 'particles' as const,
      holeCards: 4 as const,
      cards,
      weights: new Float64Array(2000).fill(1),
    };
    const run = () => computeEquity({ game: 'plo4', hero, board, opponents: [range], seed: 1 });
    run();
    const t = ms(() => {
      expect(run().method).toBe('exact-over-sample');
    });
    expect(t).toBeLessThan(30 * MARGIN);
  });
  it('first advice estimate, 6-way preflop: <= 80 ms', () => {
    const pub = scenario({
      game: 'nlhe',
      seats: [0, 1, 2, 3, 4, 5],
      button: 3,
      holes: { 0: 'Ah Kd', 1: '2c 3d', 2: '4c 5d', 3: '6c 8d', 4: '9c Td', 5: 'Jc Qd' },
      script: [],
    }).pub;
    const first = (): number => {
      const t = performance.now();
      const g = adviceGen(adviceReq(pub, { seed: 3 }), () => mockPolicy);
      for (;;) {
        const r = g.next();
        if (r.done) return performance.now() - t;
        if ((r.value?.partial as Advice | undefined)?.options) return performance.now() - t;
      }
    };
    first();
    expect(first()).toBeLessThan(80 * MARGIN);
  });
});
