// Independent re-derivations of the precomputed chart numbers (curriculum.md section 10 pins).
import { describe, expect, it } from 'vitest';
import { omahaHigh, parseCards, randBelow, seedRng } from '../../src/sim/engine';
import { getChart } from '../../src/sim/charts';
import { add, frac, toNumber } from '../../src/sim/math/fraction';
import { HAND_COUNTS } from '../../src/sim/charts/defs/hand-rankings';
import { NLHE_ROWS, PLO4_ROWS, PLO5_ROWS } from '../../src/sim/charts/defs/preflop-odds';
import { BOARD_ROWS } from '../../src/sim/charts/defs/hilo';
import { MATCHUPS } from '../../src/sim/charts/defs/matchups';
import { PLO4_MATCHUPS, PLO5_MATCHUPS, HILO_MATCHUPS } from '../../src/sim/charts/defs/plo';
import {
  bothCards,
  oneCard,
  riverCard,
  rule4Corrected,
  unseenOnFlop,
} from '../../src/sim/charts/calc/outs';
import {
  BET_SIZES,
  bluffBreakEven,
  maxRaiseTo,
  mdf,
  requiredEquity,
  requiredEquityMoney,
  impliedOddsExtra,
} from '../../src/sim/charts/calc/potodds';
import { RAKE_PRESETS, interval95, rakeCost, riskOfRuin } from '../../src/sim/charts/calc/bankroll';
import { VSRAND169 } from '../../src/sim/charts/tables/vsrand169';
import { classLabel } from '../../src/sim/math/combos';
import { vsRandomEquity } from '../../src/sim/math/vsRandom';
import { ALL_CLASSES, classCombos } from '../../src/sim/charts/ranges';
import { choose } from '../../src/sim/charts/util';

const ratio = (r: { p: { num: bigint; den: bigint } }) => `${r.p.num}/${r.p.den}`;

describe('hand-rankings counts', () => {
  it('five-card counts match the closed forms', () => {
    const C = choose;
    const total = C(52, 5);
    const sf = 40n;
    const exp = [
      sf,
      13n * 48n,
      13n * 4n * 12n * 6n,
      4n * C(13, 5) - sf,
      10n * 4n ** 5n - sf,
      13n * 4n * C(12, 2) * 16n,
      C(13, 2) * 36n * 44n,
      13n * 6n * C(12, 3) * 64n,
    ];
    const high = total - exp.reduce((a, b) => a + b, 0n);
    expect(HAND_COUNTS.five.counts).toEqual([...exp, high]);
    expect(HAND_COUNTS.five.total).toBe(2598960n);
  });
  it.each(['five', 'seven', 'plo4', 'plo5'] as const)('%s sums to its total', (k) => {
    expect(HAND_COUNTS[k].counts.reduce((a, b) => a + b, 0n)).toBe(HAND_COUNTS[k].total);
  });
  it('pins the 7-card and Omaha totals', () => {
    expect(HAND_COUNTS.seven.total).toBe(133784560n);
    expect(HAND_COUNTS.plo4.total).toBe(463563500400n);
    expect(HAND_COUNTS.plo5.total).toBe(3986646103440n);
  });
});

describe('preflop-odds', () => {
  it('Hold’em rows are the curriculum 2.3 fractions', () => {
    expect(NLHE_ROWS.map(ratio)).toEqual([
      '1/17',
      '4/17',
      '1/221',
      '2/663',
      '2/221',
      '8/663',
      '1/39',
      '1467/54145',
      '563/23030',
      '144/1225',
      '47/245',
      '227/700',
      '33/3920',
      '429/3920',
      '19371/302680',
      '16/1225',
      '17/175',
      '206/1225',
      '4/1225',
    ]);
  });
  it('PLO4 and PLO5 rows', () => {
    expect(PLO4_ROWS.map(ratio)).toEqual([
      '2808/20825',
      '12168/20825',
      '2197/20825',
      '3432/20825',
      '44/4165',
      '6961/270725',
      '1349/4165',
    ]);
    expect(PLO5_ROWS[6]!.p).toEqual(frac(2257, 54145));
    expect(PLO5_ROWS[7]!.p).toEqual(frac(2053, 4165));
    const suits = PLO5_ROWS.slice(0, 6).reduce((a, r) => add(a, r.p), frac(0));
    expect(suits).toEqual(frac(1));
  });
  it('JTs flop rows re-derived by brute force over all 19,600 flops', () => {
    const jt = [9, 8]; // ranks 0=2 .. 12=A; J=9, T=8
    const deck: number[] = [];
    for (let c = 0; c < 52; c++) {
      const r = c % 13;
      const s = Math.floor(c / 13);
      if (!(s === 0 && (r === 9 || r === 8))) deck.push(c);
    }
    const hasStraight = (m: number): boolean => {
      const mm = (m << 1) | ((m >> 12) & 1); // bit 0 = ace playing low
      for (let lo = 0; lo <= 9; lo++) if (((mm >> lo) & 0b11111) === 0b11111) return true;
      return false;
    };
    let straight = 0;
    let open = 0;
    let gut = 0;
    let openNoFlush = 0;
    let gutNoFlush = 0;
    for (let a = 0; a < 50; a++)
      for (let b = a + 1; b < 50; b++)
        for (let c = b + 1; c < 50; c++) {
          let m = (1 << jt[0]!) | (1 << jt[1]!);
          let spades = 2;
          for (const k of [a, b, c]) {
            m |= 1 << (deck[k]! % 13);
            if (deck[k]! < 13) spades++;
          }
          if (hasStraight(m)) {
            straight++;
            continue;
          }
          let outs = 0;
          for (let r = 0; r < 13; r++) if (!(m & (1 << r)) && hasStraight(m | (1 << r))) outs++;
          if (outs === 2) open++;
          else if (outs === 1) gut++;
          if (spades < 5) {
            if (outs === 2) openNoFlush++;
            else if (outs === 1) gutNoFlush++;
          }
        }
    // Rank-level ("no straight yet", flush flops allowed) is what the chart pins (C4); the
    // stricter "no straight and no flush yet" counts are 1881 and 3258.
    expect([straight, open, gut]).toEqual([256, 1904, 3296]);
    expect([openNoFlush, gutNoFlush]).toEqual([1881, 3258]);
  });
});

describe('outs', () => {
  it('pins from curriculum 2.4', () => {
    expect(bothCards(9, 47)).toEqual(frac(378, 1081));
    expect(bothCards(8, 47)).toEqual(frac(340, 1081));
    expect(bothCards(4, 47)).toEqual(frac(178, 1081));
    expect(bothCards(15, 47)).toEqual(frac(585, 1081));
    expect(bothCards(20, 45)).toEqual(frac(23, 33));
    expect(bothCards(20, 44)).toEqual(frac(335, 473));
    expect(oneCard(9, 47)).toEqual(frac(9, 47));
    expect(riverCard(9, 47)).toEqual(frac(9, 46));
    expect(unseenOnFlop('nlhe')).toBe(47);
    expect(unseenOnFlop('plo4')).toBe(45);
    expect(unseenOnFlop('plo5')).toBe(44);
  });
  it('the corrected rule of 4 is within 1.2 points for 1..21 outs (max 1.16 at 14)', () => {
    let worst = 0;
    let at = 0;
    for (let n = 1; n <= 21; n++) {
      const gap = Math.abs(rule4Corrected(n) - toNumber(bothCards(n, 47)) * 100);
      if (gap > worst) [worst, at] = [gap, n];
    }
    expect(worst).toBeLessThan(1.2);
    expect(worst).toBeGreaterThan(1.1);
    expect(at).toBe(14);
  });
});

describe('pot odds and pot limit', () => {
  it('exact pins', () => {
    const f = (x: ReturnType<typeof requiredEquity>) => `${x.num}/${x.den}`;
    expect(BET_SIZES.map((s) => f(requiredEquity(s.b)))).toEqual([
      '1/6',
      '1/5',
      '1/4',
      '2/7',
      '3/10',
      '1/3',
      '3/8',
      '2/5',
    ]);
    expect(BET_SIZES.map((s) => f(mdf(s.b)))).toEqual([
      '4/5',
      '3/4',
      '2/3',
      '3/5',
      '4/7',
      '1/2',
      '2/5',
      '1/3',
    ]);
    expect(BET_SIZES.map((s) => f(bluffBreakEven(s.b)))).toEqual([
      '1/5',
      '1/4',
      '1/3',
      '2/5',
      '3/7',
      '1/2',
      '3/5',
      '2/3',
    ]);
    expect(requiredEquityMoney(60, 30)).toEqual(frac(1, 4));
    expect(impliedOddsExtra(15, 5, frac(9, 46))).toEqual(frac(50, 9));
  });
  it('BB vs a 2.5 bb open needs 3/11', () => {
    // pot 1.5 + 2.5 = 4 bb, call 1.5: in half-bb units, pot 8 (incl. open), call 3 -> 3 / 11
    expect(frac(3, 8 + 3)).toEqual(frac(3, 11));
  });
  it('max raise-to examples 350 / 250 / 7 / 23', () => {
    expect(maxRaiseTo(150, 100, 0)).toBe(350);
    expect(maxRaiseTo(150, 50, 0)).toBe(250);
    expect(maxRaiseTo(5, 2, 2)).toBe(7);
    expect(maxRaiseTo(10, 7, 1)).toBe(23);
  });
});

describe('equity-169', () => {
  const eq = (l: string) => frac(VSRAND169[l]![0], VSRAND169[l]![1]);
  it('pins AA, KK, 72o, 32o and the symmetry sum (every combo averages 1/2)', () => {
    expect(eq('AA')).toEqual(frac(893604787, 1048786200));
    expect(eq('KK')).toEqual(frac(864154519, 1048786200));
    expect(eq('72o')).toEqual(frac(725417041, 2097572400));
    expect(eq('32o')).toEqual(frac(271033439, 839028960));
    let n = 0n;
    let d = 1n;
    for (const l of ALL_CLASSES) {
      const e = eq(l);
      const w = BigInt(classCombos(l));
      n = n * e.den + w * e.num * d;
      d *= e.den;
    }
    expect(frac(n, d)).toEqual(frac(663));
  });
});

describe('equity-169 agrees with the math WP table (two independent computations)', () => {
  it('every class', () => {
    for (let id = 0; id < 169; id++) {
      const [n, d] = VSRAND169[classLabel(id)]!;
      expect(vsRandomEquity(id), classLabel(id)).toEqual(frac(n, d));
    }
  });
});

describe('matchup tables', () => {
  it('percent strings match the curriculum 2.7 list', () => {
    const pct = MATCHUPS.map((m) => ((m.num / m.den) * 100).toFixed(2));
    expect(pct).toEqual([
      '82.64',
      '81.26',
      '87.86',
      '70.01',
      '46.21',
      '42.84',
      '46.96',
      '50.08',
      '55.57',
      '50.42',
      '81.11',
      '74.17',
      '74.02',
      '58.82',
      '60.69',
      '53.98',
      '67.00',
    ]);
  });
  it('PLO and hi-lo matchups are reduced and match the curriculum percentages', () => {
    expect(PLO4_MATCHUPS.map((m) => ((m.num / m.den) * 100).toFixed(2))).toEqual([
      '61.55',
      '63.38',
      '57.20',
      '52.11',
      '50.85',
      '53.47',
      '57.29',
      '60.68',
    ]);
    expect(PLO5_MATCHUPS.map((m) => ((m.num / m.den) * 100).toFixed(2))).toEqual([
      '55.10',
      '51.78',
    ]);
    expect(HILO_MATCHUPS.map((m) => ((m.num / m.den) * 100).toFixed(2))).toEqual([
      '65.63',
      '51.41',
      '58.53',
      '52.59',
    ]);
    for (const m of [...MATCHUPS, ...PLO4_MATCHUPS, ...PLO5_MATCHUPS, ...HILO_MATCHUPS]) {
      const f = frac(m.num, m.den);
      expect([f.num, f.den]).toEqual([BigInt(m.num), BigInt(m.den)]);
    }
  });
});

describe('hi-lo board rows (rank-level re-derivation)', () => {
  // count k-card boards by number of distinct low ranks (A-8: 8 ranks x 4 cards; 5 ranks of 4 high cards)
  function lowRankDist(k: number): Map<number, bigint> {
    const out = new Map<number, bigint>();
    // choose how many cards come from low cards: j, with a distinct low ranks among them
    for (let j = 0; j <= k; j++) {
      const highWays = choose(20, k - j);
      for (let a = 1; a <= Math.min(8, j); a++) {
        if (j === 0) continue;
        // ways to pick j low cards touching exactly a of 8 ranks: C(8,a) * surj(j into a ranks, each <=4)
        let ways = 0n;
        for (let i = 0; i <= a; i++) {
          // inclusion-exclusion over ranks with zero cards
          const sign = i % 2 === 0 ? 1n : -1n;
          ways += sign * choose(a, i) * choose(4 * (a - i), j);
        }
        out.set(a, (out.get(a) ?? 0n) + choose(8, a) * ways * highWays);
      }
      if (j === 0) out.set(0, (out.get(0) ?? 0n) + highWays);
    }
    return out;
  }
  it('664/1105, 896/5525, 3472/5525, 15104/38675', () => {
    const sumGe = (k: number, m: number) => {
      let s = 0n;
      for (const [a, w] of lowRankDist(k)) if (a >= m) s += w;
      return s;
    };
    const exact = (k: number, m: number) => frac(sumGe(k, m), choose(52, k));
    expect(exact(5, 3)).toEqual(frac(664, 1105));
    expect(exact(3, 3)).toEqual(frac(896, 5525));
    expect(exact(3, 2)).toEqual(frac(3472, 5525));
    expect(exact(4, 3)).toEqual(frac(15104, 38675));
    expect(BOARD_ROWS.map(ratio)).toEqual(['664/1105', '896/5525', '3472/5525', '15104/38675']);
  });
});

describe('rake and variance models', () => {
  it('online: 11/2 cents a hand, 825/2 an hour; live: 50 and 1,500', () => {
    const on = rakeCost(RAKE_PRESETS.online.inputs);
    expect(on.perPlayerHand).toEqual(frac(11, 2));
    expect(on.perPlayerHour).toEqual(frac(825, 2));
    expect(on.bbPer100).toEqual(frac(11, 2));
    const live = rakeCost(RAKE_PRESETS.live.inputs);
    expect(live.perPlayerHand).toEqual(frac(50));
    expect(live.perPlayerHour).toEqual(frac(1500));
    expect(live.bbPer100).toEqual(frac(25));
  });
  it('intervals and risk of ruin pins', () => {
    expect(interval95(100, 1000)).toBeCloseTo(62.0, 1);
    expect(interval95(100, 10000)).toBeCloseTo(19.6, 1);
    expect(interval95(160, 10000)).toBeCloseTo(31.4, 1);
    expect(riskOfRuin(5, 100, 3000)).toBeCloseTo(0.0498, 4);
    expect(riskOfRuin(5, 160, 6000)).toBeCloseTo(0.096, 3);
  });
});

describe('plo-hand-classes: random-hand tables per game', () => {
  const rows = (game: string) => {
    const d = getChart('plo-hand-classes')!.data(game as never, { section: 'random' });
    if (d.kind !== 'table') throw new Error('table');
    return d;
  };
  it('PLO5 and Big O have their own five-card hands and values', () => {
    const tables = ['plo4', 'plo5', 'plo8', 'plo5-8'].map((g) => rows(g));
    expect(new Set(tables.map((t) => JSON.stringify(t.rows))).size).toBe(4);
    for (const g of ['plo5', 'plo5-8']) {
      for (const r of rows(g).rows)
        expect(r[0]!.text.match(/\{\{([^}]*)\}\}/)![1]!.split(' ').length).toBe(5);
    }
    expect(rows('plo5').exactness).toEqual({ exact: false, samples: 400_000, method: 'mc' });
  });
  it('a quick seeded simulation agrees with the pinned AAKKQ double-suited share', () => {
    const hero = parseCards('As Ah Ks Kh Qc');
    const rest = Array.from({ length: 52 }, (_, i) => i).filter((c) => !hero.includes(c));
    let rng = seedRng(7);
    let w = 0;
    const N = 20000;
    for (let t = 0; t < N; t++) {
      for (let i = 0; i < 10; i++) {
        const [j, r2] = randBelow(rng, rest.length - i);
        rng = r2;
        [rest[i], rest[i + j]] = [rest[i + j]!, rest[i]!];
      }
      const a = omahaHigh(hero, rest.slice(5, 10));
      const b = omahaHigh(rest.slice(0, 5), rest.slice(5, 10));
      w += a > b ? 1 : a === b ? 0.5 : 0;
    }
    expect((w / N) * 100).toBeGreaterThan(62);
    expect((w / N) * 100).toBeLessThan(65.5);
  });
});

describe('plo-hand-classes: Big O matchups are their own five-card table', () => {
  it('differs from the PLO Hi-Lo table and uses five-card hands', () => {
    const get = (g: string) => {
      const d = getChart('plo-hand-classes')!.data(g as never, { section: 'matchups' });
      if (d.kind !== 'table') throw new Error('table');
      return d;
    };
    const a = get('plo8');
    const b = get('plo5-8');
    expect(JSON.stringify(a.rows)).not.toBe(JSON.stringify(b.rows));
    for (const r of b.rows) {
      for (const side of r[0]!.text.match(/\{\{([^}]*)\}\}/g)!)
        expect(side.slice(2, -2).split(' ').length).toBe(5);
    }
    expect(b.note).toContain('850,668');
  });
});
