import { describe, expect, it } from 'vitest';
import { parseCards } from '../engine/cards';
import { evaluateShowdown } from '../engine/eval';
import type { GameId } from '../engine/types';
import { frac, toNumber } from './fraction';
import { computeEquity } from './equity';
import { allHoldemCombos, holdemRangeOf, particlesOf } from './testkit';
import type { EquityResult, Range } from './types';

/** The full-preflop Omaha enumerations take about 3 minutes: run with SLOW_TESTS=1 (verified green); the default suite keeps each test under about 2 s. */
const SLOW = !!process.env.SLOW_TESTS;
const BIG = { exactBudget: 1e12 };
function hu(game: GameId, hero: string, villain: string, board = '', opts = BIG): EquityResult {
  const holeN = game === 'nlhe' ? 2 : game.startsWith('plo5') ? 5 : 4;
  const opp: Range = holeN === 2 ? holdemRangeOf(villain) : particlesOf(holeN, [villain]);
  return computeEquity(
    { game, hero: parseCards(hero), board: parseCards(board), opponents: [opp], seed: 1 },
    opts,
  );
}
const exactIs = (r: EquityResult, n: number, d: number) => {
  expect(r.method === 'exact' || r.method === 'exact-over-sample').toBe(true);
  expect(r.equity.exact).toEqual(frac(n, d));
  expect(r.equity.se).toBe(0);
};

describe("Hold'em exact pins (simulator 3.3, curriculum section 10)", () => {
  it('preflop AA v KK, every board of C(48,5)', { timeout: 60000 }, () => {
    exactIs(hu('nlhe', 'As Ah', 'Kd Kc'), 29603, 36432);
  });
  it.skipIf(!SLOW)('preflop matchups, all pinned pairs', { timeout: 120000 }, () => {
    exactIs(hu('nlhe', 'As Ks', 'Qh Qd'), 197833, 428076);
    exactIs(hu('nlhe', 'As Kd', '2h 2c'), 201023, 428076);
    exactIs(hu('nlhe', 'Ks Kh', 'Ad Kc'), 299687, 428076);
    exactIs(hu('nlhe', 'Ah Kh', 'Jc Tc'), 2097857, 3424608);
    exactIs(hu('nlhe', '7h 2d', 'As Ac'), 107683, 856152);
    exactIs(hu('nlhe', 'As Ah', 'Ks Kh'), 707495, 856152);
    exactIs(hu('nlhe', 'As Ah', 'Ad Kd'), 3008843, 3424608);
  });
  it('postflop (990 runouts)', () => {
    exactIs(hu('nlhe', 'Jh Th', 'As Ad', '9h 8c 2h'), 557, 990);
    exactIs(hu('nlhe', 'Ah Kh', 'Qs Qc', '9h 8c 2d'), 280, 990);
    exactIs(hu('nlhe', '7h 7d', 'As Ks', 'Kh 7c 2d'), 974, 990);
  });
  it('turn and river are exact too', () => {
    const t = hu('nlhe', 'Jh Th', 'As Ad', '9h 8c 2h 3d');
    expect(t.equity.exact).not.toBeNull();
    const r = hu('nlhe', 'Jh Th', 'As Ad', '9h 8c 2h 3d Kh');
    expect(r.equity.exact).toEqual(frac(1));
  });
  it('default budget: flop vs a full range is exact, preflop vs a full range is Monte Carlo', () => {
    const flop = computeEquity({
      game: 'nlhe',
      hero: parseCards('As Ah'),
      board: parseCards('Kd 7c 2s'),
      opponents: [allHoldemCombos()],
      seed: 3,
    });
    expect(flop.method).toBe('exact');
    expect(flop.equity.exact).not.toBeNull();
    expect(flop.perHolding!.length).toBe(1326);
    const pre = computeEquity(
      {
        game: 'nlhe',
        hero: parseCards('As Ah'),
        board: [],
        opponents: [allHoldemCombos()],
        seed: 3,
      },
      { targetN: 20000 },
    );
    expect(pre.method).toBe('mc');
    expect(pre.equity.n).toBe(20000);
    // exact is 893604787/1048786200 = 0.852037
    expect(Math.abs(pre.equity.value - 0.852037)).toBeLessThan(4 * pre.equity.se);
    expect(pre.equity.se).toBeGreaterThan(0);
  });
});

describe('Omaha exact pins', () => {
  it.skipIf(!SLOW)('PLO4 AsAhKsKh v JdTd9c8c, every board', { timeout: 120000 }, () => {
    exactIs(hu('plo4', 'As Ah Ks Kh', 'Jd Td 9c 8c'), 166923, 271502);
  });
  it.skipIf(!SLOW)('PLO4 more matchups', { timeout: 300000 }, () => {
    exactIs(hu('plo4', 'As Ah 7c 2d', 'Kd Kc Qd Jc'), 44373, 77572);
    exactIs(hu('plo4', 'As Ah 7c 2d', 'Kd Qc Jd Tc'), 10106, 19393);
    exactIs(hu('plo4', 'As Ah 7c 2d', '9h 8h 7d 6d'), 481, 946);
    exactIs(hu('plo4', 'As Ah Ks Kh', 'Jd Tc 9d 8c'), 668445, 1086008);
    exactIs(hu('plo4', 'As Ah Ks Kh', 'Qd Qc Jd Jc'), 344159, 543004);
  });
  it('PLO4 flop: top set vs wrap (820 runouts)', () => {
    exactIs(hu('plo4', '9s 9h 4c 3d', 'Js Td 7c 6h', '9d 8s 2c'), 187, 410);
  });
  it.skipIf(!SLOW)('PLO5 pins', { timeout: 300000 }, () => {
    exactIs(hu('plo5', 'As Ah Ks Qh 9c', 'Jd Td 9h 8c 7c'), 312477, 567112);
    exactIs(hu('plo5', 'As Ah 7c 4d 2s', 'Kd Kc Qd Jc Th'), 146827, 283556);
  });
  it.skipIf(!SLOW)('PLO8 pins: share, scoop, quartering', { timeout: 300000 }, () => {
    const r = hu('plo8', 'As 2s 3d Kd', 'Ac 2c Qh Jh');
    exactIs(r, 2389621, 4344032);
    expect(r.scoop!.exact).toEqual(frac(5983, 19393));
    expect(r.hi.value + r.lo!.value).toBeCloseTo(r.equity.value, 12);
    exactIs(hu('plo8', 'As 2s Kd Kc', 'Qh Qd Jh Td'), 203641, 310288);
    exactIs(hu('plo8', 'Ah 2h 3s Ks', '9d 8d 7c 6c'), 2542513, 4344032);
    exactIs(hu('plo8', 'As 2s 3d Kc', 'Kh Kd Qh Qd'), 14501, 28208);
    exactIs(hu('plo8', 'As 2s 3d Kc', 'Ad 2d 7h 7c'), 285555, 543004);
  });
});

describe('multiway and Monte Carlo', () => {
  it('3-way river exact equals brute force through the engine evaluator', () => {
    const board = parseCards('Kd 7c 2s 9h 4d');
    const hero = parseCards('As Ah');
    const a = holdemRangeOf('Kh Qh', 'Jc Jd', '8s 8h', 'Ac Kc');
    const b = holdemRangeOf('Qs Qd', '7h 7d', 'Th 9d', 'Ad 3d');
    const r = computeEquity({ game: 'nlhe', hero, board, opponents: [a, b], seed: 1 });
    expect(r.method).toBe('exact');
    // brute force
    const hands = (rg: typeof a) => {
      const out: number[][] = [];
      rg.weights.forEach((w, i) => {
        if (w > 0) out.push(i as unknown as number[]);
      });
      return out;
    };
    void hands;
    const sets = [
      ['Kh Qh', 'Jc Jd', '8s 8h', 'Ac Kc'],
      ['Qs Qd', '7h 7d', 'Th 9d', 'Ad 3d'],
    ].map((l) => l.map((s) => parseCards(s)));
    let num = 0;
    let den = 0;
    for (const x of sets[0]!) {
      for (const y of sets[1]!) {
        const all = [...hero, ...x, ...y, ...board];
        if (new Set(all).size !== all.length) continue;
        const v = [hero, x, y].map((h) => evaluateShowdown('nlhe', h, board).hi);
        const best = Math.max(...v);
        const winners = v.filter((q) => q === best).length;
        den += 120;
        if (v[0] === best) num += 120 / winners;
      }
    }
    expect(r.equity.exact).toEqual(frac(num, den));
  });
  it('Monte Carlo is deterministic per seed and reports n and se', () => {
    const req = {
      game: 'nlhe' as const,
      hero: parseCards('Qs Jd'),
      board: [],
      opponents: [allHoldemCombos(), allHoldemCombos(), allHoldemCombos()],
      seed: 99,
    };
    const a = computeEquity(req, { targetN: 4000 });
    const b = computeEquity(req, { targetN: 4000 });
    expect(a).toEqual(b);
    expect(a.equity.n).toBe(4000);
    expect(a.equity.exact).toBeNull();
    const c = computeEquity({ ...req, seed: 100 }, { targetN: 4000 });
    expect(c.equity.value).not.toBe(a.equity.value);
  });
  it(
    'MC agrees with exact within 4 sigma on seeded spots (Hold em, PLO4, PLO8)',
    { timeout: 120000 },
    () => {
      const spots: [GameId, string, string, string][] = [
        ['nlhe', 'Ts 9s', 'Ac Kd', '2s 7s Qd'],
        ['nlhe', 'Ah Qh', 'Jc Jd', '2c 7d 9h'],
        ['plo4', 'As Kh Qd Jc', 'Th 9h 8c 7c', '2s 3d 4h'],
        ['plo8', 'As 2h 7d Kc', 'Ad 3h 4s Qc', '5s 6h Jd'],
      ];
      for (const [g, h, v, b] of spots) {
        const ex = hu(g, h, v, b);
        const holeN = g === 'nlhe' ? 2 : 4;
        const opp: Range = holeN === 2 ? holdemRangeOf(v) : particlesOf(4, [v]);
        const mc = computeEquity(
          { game: g, hero: parseCards(h), board: parseCards(b), opponents: [opp], seed: 7 },
          { forceMc: true, targetN: 8000, firstN: 8000 },
        );
        expect(mc.method).toBe('mc');
        expect(Math.abs(mc.equity.value - toNumber(ex.equity.exact!))).toBeLessThan(
          4 * mc.equity.se + 1e-9,
        );
      }
    },
  );
  it('hi-lo bookkeeping: lowPossible and hi + lo = equity in MC', () => {
    const r = computeEquity(
      {
        game: 'plo8',
        hero: parseCards('As 2h 7d Kc'),
        board: parseCards('3s 4h 9d'),
        opponents: [particlesOf(4, ['Ad 5h 6s Qc', 'Kd Kh 8s 9c'])],
        seed: 5,
      },
      { forceMc: true, targetN: 3000, firstN: 3000 },
    );
    expect(r.lo).not.toBeNull();
    expect(r.hi.value + r.lo!.value).toBeCloseTo(r.equity.value, 9);
    expect(r.lowPossible!.value).toBeGreaterThan(0.3);
  });
  it('rejects bad input', () => {
    expect(() =>
      computeEquity({
        game: 'nlhe',
        hero: parseCards('As Ah'),
        board: parseCards('As 2d 3c'),
        opponents: [holdemRangeOf('Kd Kc')],
        seed: 1,
      }),
    ).toThrow();
    expect(() =>
      computeEquity({
        game: 'nlhe',
        hero: parseCards('As Ah'),
        board: [],
        opponents: [holdemRangeOf('As Kc')],
        seed: 1,
      }),
    ).toThrow(/no holdings/);
  });
});

describe('incompatible ranges', () => {
  it('report an unknown equity (infinite se, n = 0), never a certain 0%', () => {
    const r = computeEquity({
      game: 'nlhe',
      hero: parseCards('As Ah'),
      board: [],
      opponents: [holdemRangeOf('Ks Kh'), holdemRangeOf('Ks Kh')],
      seed: 1,
      maxMs: 100,
    });
    expect(r.equity.n).toBe(0);
    expect(r.equity.se).toBe(Infinity);
  });
});
