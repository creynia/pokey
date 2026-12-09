import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 120_000 });
import { parseCards } from '../cards';
import { nextU32, seedRng } from '../rng';
import { categoryOf } from './high';
import { omahaLow } from './low';
import { omahaBest, omahaHigh, omahaPairTable, omahaValueFromTable } from './omaha';
import { evaluateShowdown } from './index';
import fixtures from './__fixtures__/omaha-boards.json';
import { oracleKeyBest, oracleKey5 } from '../__tests__/oracle';

const cat = (hole: string, board: string): string =>
  categoryOf(omahaHigh(parseCards(hole), parseCards(board)));

describe('Omaha: exactly two from hand', () => {
  it('four to a flush in hand with one on board is not a flush', () => {
    expect(cat('As Ks Qs Js 2d', '9s 3c 4d 7h 8c'.replace('2d ', ''))).not.toBe('flush');
    expect(cat('As Ks Qs Js', '9s 3c 4d 7h 8c')).not.toBe('flush');
  });
  it('a board straight does not play', () => {
    expect(cat('2c 2d Kh Kd', '5s 6d 7c 8h 9s')).toBe('pair');
  });
  it('board quads with no pair in hand play only as trips-or-better through the hand', () => {
    // hole A K Q J: best is quads? no: exactly two hole cards + three board; board 9999x gives trips at most
    expect(cat('As Kd Qc Jh', '9s 9d 9c 9h 2s')).toBe('trips');
    expect(cat('9s 2d Qc Jh', '9d 9c 9h 2s 3d')).toBe('quads');
  });
  it('a flush needs two suited hole cards and three suited board cards', () => {
    expect(cat('As 2s Kd Qd', '3s 4s 9s Kc 2h')).toBe('flush');
    expect(cat('As 2d Kd Qd', '3s 4s 9s 7s 2h')).not.toBe('flush');
  });
  it('the pair-table path equals the direct path on 1,000 seeded holdings', () => {
    let rng = seedRng(4242);
    const draw = (n: number): number[] => {
      const deck = Array.from({ length: 52 }, (_, i) => i);
      const out: number[] = [];
      for (let j = 0; j < n; j++) {
        const [u, next] = nextU32(rng);
        rng = next;
        const k = j + (u % (52 - j));
        [deck[j], deck[k]] = [deck[k]!, deck[j]!];
        out.push(deck[j]!);
      }
      return out;
    };
    for (let i = 0; i < 1000; i++) {
      const size = i % 2 === 0 ? 4 : 5;
      const cards = draw(5 + size);
      const board = cards.slice(0, 5);
      const hole = cards.slice(5);
      const unseen = Array.from({ length: 52 }, (_, c) => c).filter((c) => !board.includes(c));
      const table = omahaPairTable(board, unseen);
      expect(omahaValueFromTable(table, hole)).toBe(omahaHigh(hole, board));
      // independent oracle: best of every 2+3 combination
      let best = -1;
      for (let a = 0; a < size; a++)
        for (let b = a + 1; b < size; b++)
          for (let x = 0; x < 5; x++)
            for (let y = x + 1; y < 5; y++)
              for (let z = y + 1; z < 5; z++)
                best = Math.max(
                  best,
                  oracleKey5([hole[a]!, hole[b]!, board[x]!, board[y]!, board[z]!]),
                );
      const picked = oracleKeyBest([...omahaBest(hole, board).cards]);
      expect(picked).toBe(best);
    }
  });
});

describe('Omaha: exact per-board category counts vs the C fixtures', () => {
  const NAMES = [
    'high-card',
    'pair',
    'two-pair',
    'trips',
    'straight',
    'flush',
    'full-house',
    'quads',
    'straight-flush',
  ];
  for (const fx of fixtures) {
    it(`PLO${fx.k} board ${fx.board.join(',')}`, () => {
      const board = fx.board;
      const unseen = Array.from({ length: 52 }, (_, c) => c).filter((c) => !board.includes(c));
      const table = omahaPairTable(board, unseen);
      const counts = new Array<number>(9).fill(0);
      const n = unseen.length;
      const h: number[] = [];
      const walk = (start: number): void => {
        if (h.length === fx.k) {
          const v = omahaValueFromTable(table, h);
          const c = v >>> 20;
          counts[c === 9 ? 8 : c]!++;
          return;
        }
        for (let i = start; i < n; i++) {
          h.push(unseen[i]!);
          walk(i + 1);
          h.pop();
        }
      };
      walk(0);
      expect(counts).toEqual(fx.cats);
      expect(NAMES).toHaveLength(9);
    });
  }
  it('every fixture board totals C(47,k)', () => {
    for (const fx of fixtures) {
      const total = fx.cats.reduce((a, b) => a + b, 0);
      expect(total).toBe(fx.k === 4 ? 178_365 : 1_533_939);
    }
  });
});

describe('Omaha: pinned overall tables (sampled, fixed seed)', () => {
  // simulator.md 2.9: PLO4 high-card 2.9881%, pair 26.4593%, two pair 36.8398%, straight 11.2799%, flush 6.7341%.
  const PLO4: Record<string, number> = {
    'high-card': 0.029881,
    pair: 0.264593,
    'two-pair': 0.368398,
    trips: 0.087825,
    straight: 0.112799,
    flush: 0.067341,
    'full-house': 0.063475,
    quads: 0.0048,
    'straight-flush': 0.000887,
  };
  const PLO5: Record<string, number> = {
    'high-card': 0.007788,
    pair: 0.166678,
    'two-pair': 0.376137,
    trips: 0.096588,
    straight: 0.152477,
    flush: 0.096048,
    'full-house': 0.095621,
    quads: 0.007197,
    'straight-flush': 0.001466,
  };
  for (const [k, pins] of [
    [4, PLO4],
    [5, PLO5],
  ] as const) {
    it(`PLO${k}: 60,000 seeded deals match the exact frequencies within 5 standard errors`, () => {
      const N = 60_000;
      let rng = seedRng(1000 + k);
      const tally: Record<string, number> = {};
      for (let i = 0; i < N; i++) {
        const deck = Array.from({ length: 52 }, (_, c) => c);
        const cards: number[] = [];
        for (let j = 0; j < 5 + k; j++) {
          const [u, next] = nextU32(rng);
          rng = next;
          const m = j + (u % (52 - j));
          [deck[j], deck[m]] = [deck[m]!, deck[j]!];
          cards.push(deck[j]!);
        }
        let c = categoryOf(omahaHigh(cards.slice(5), cards.slice(0, 5)));
        if (c === 'royal-flush') c = 'straight-flush';
        tally[c] = (tally[c] ?? 0) + 1;
      }
      for (const [name, p] of Object.entries(pins)) {
        const se = Math.sqrt((p * (1 - p)) / N);
        expect(Math.abs((tally[name] ?? 0) / N - p), name).toBeLessThan(5 * se);
      }
    });
  }
});

describe('evaluateShowdown', () => {
  it("Hold'em plays the best five of seven", () => {
    const h = evaluateShowdown('nlhe', parseCards('As Ks'), parseCards('Qs Js Ts 2d 3c'));
    expect(h.hiCategory).toBe('royal-flush');
    expect(h.lo).toBeNull();
  });
  it('Hi-lo games report the low and its cards; high-only Omaha has none', () => {
    const hole = parseCards('As 2d Kc Qh');
    const board = parseCards('3s 5d 8c Kd Qs');
    const h = evaluateShowdown('plo8', hole, board);
    expect(h.lo).toBe(0x85321);
    expect(h.loCards).toHaveLength(5);
    expect(h.hiCards).toHaveLength(5);
    expect(evaluateShowdown('plo4', hole, board).lo).toBeNull();
  });
  it('rejects the wrong number of hole cards', () => {
    expect(() =>
      evaluateShowdown('plo4', parseCards('As Ks'), parseCards('Qs Js Ts 2d 3c')),
    ).toThrow();
  });
});

describe('Omaha hi-lo: a qualifying low (sampled, fixed seed)', () => {
  // simulator.md 2.9: 20881856/59984925 = 34.81% (4 cards), 5106015296/11865018165 = 43.03% (5 cards).
  for (const [k, p] of [
    [4, 20881856 / 59984925],
    [5, 5106015296 / 11865018165],
  ] as const) {
    it(`${k} hole cards: 60,000 deals within 5 standard errors of ${(p * 100).toFixed(2)}%`, () => {
      const N = 60_000;
      let rng = seedRng(31 + k);
      let n = 0;
      for (let i = 0; i < N; i++) {
        const deck = Array.from({ length: 52 }, (_, c) => c);
        const cards: number[] = [];
        for (let j = 0; j < 5 + k; j++) {
          const [u, next] = nextU32(rng);
          rng = next;
          const m = j + (u % (52 - j));
          [deck[j], deck[m]] = [deck[m]!, deck[j]!];
          cards.push(deck[j]!);
        }
        if (omahaLow(cards.slice(5), cards.slice(0, 5))) n++;
      }
      expect(Math.abs(n / N - p)).toBeLessThan(5 * Math.sqrt((p * (1 - p)) / N));
    });
  }
});
