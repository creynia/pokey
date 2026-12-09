// OWNER: study WP. Every generated deck: 200 cards per deck from a fixed seed build, round-trip
// through their code, and their answers match an independent brute-force path written here
// (a naive 5-card ranker and exhaustive enumeration, not the engine's evaluators).
import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });
import { parseCards } from '../../src/sim/engine';
import type { Card } from '../../src/sim/engine';
import {
  DECK_GENERATORS,
  GENERATED_DECK_IDS,
  getDeckGenerator,
  templatesOf,
} from '../../src/sim/flash';
import type { FlashCard } from '../../src/sim/flash';
import { bothCards } from '../../src/sim/charts/calc/outs';
import { frac, toNumber } from '../../src/sim/math/fraction';
import { parseRange } from '../../src/sim/math/rangeText';
import { classId } from '../../src/sim/math/combos';
import { ploOpens } from '../../src/sim/math/ploPoints';
import { DEFEND_RANGES, OPEN_RANGES } from '../../src/sim/math/nlheCharts';
import type { ChartPosition, DefendSpot } from '../../src/sim/math/nlheCharts';

// ---------- naive reference implementations ----------
const rk = (c: Card) => c >> 2;
const st = (c: Card) => c & 3;
/** [category, ...tiebreakers]; compare lexicographically. */
function rank5(cs: readonly Card[]): number[] {
  const counts = new Map<number, number>();
  for (const c of cs) counts.set(rk(c), (counts.get(rk(c)) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ranks = cs.map(rk).sort((a, b) => b - a);
  const flush = cs.every((c) => st(c) === st(cs[0]!));
  let top = -1;
  const set = new Set(ranks);
  if (set.size === 5) {
    if (ranks[0]! - ranks[4]! === 4) top = ranks[0]!;
    else if (ranks[0] === 12 && ranks[1] === 3) top = 3;
  }
  const g = groups.map((x) => x[1]).join('');
  const key = groups.map((x) => x[0]);
  if (top >= 0 && flush) return [8, top];
  if (g === '41') return [7, ...key];
  if (g === '32') return [6, ...key];
  if (flush) return [5, ...ranks];
  if (top >= 0) return [4, top];
  if (g === '311') return [3, ...key];
  if (g === '221') return [2, ...key];
  if (g === '2111') return [1, ...key];
  return [0, ...ranks];
}
const cmpArr = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? -1) - (b[i] ?? -1);
    if (d) return Math.sign(d);
  }
  return 0;
};
function subsets<T>(xs: readonly T[], k: number): T[][] {
  const out: T[][] = [];
  const go = (i: number, cur: T[]) => {
    if (cur.length === k) return void out.push([...cur]);
    for (let j = i; j < xs.length; j++) go(j + 1, [...cur, xs[j]!]);
  };
  go(0, []);
  return out;
}
/** Best hand by brute force: Hold'em best five of all; Omaha exactly two + three. */
function best(hole: readonly Card[], board: readonly Card[], omaha: boolean): number[] {
  const hands = omaha
    ? subsets(hole, 2).flatMap((h) => subsets(board, 3).map((b) => [...h, ...b]))
    : subsets([...hole, ...board], 5);
  return hands.map(rank5).reduce((a, b) => (cmpArr(a, b) >= 0 ? a : b));
}
/** Low: five distinct ranks <= 8 (ace low), exactly two hole + three board; smaller is better. */
function lowOf(hole: readonly Card[], board: readonly Card[]): number[] | null {
  const lr = (c: Card) => (rk(c) === 12 ? 1 : rk(c) + 2);
  let bestLow: number[] | null = null;
  for (const h of subsets(hole, 2))
    for (const b of subsets(board, 3)) {
      const five = [...h, ...b].map(lr);
      if (five.some((x) => x > 8) || new Set(five).size !== 5) continue;
      const v = [...five].sort((a, b2) => b2 - a);
      if (!bestLow || cmpArr(v, bestLow) < 0) bestLow = v;
    }
  return bestLow;
}
const lowStr = (v: number[]) => v.map((x) => (x === 1 ? 'A' : String(x))).join('-');
const tokens = (s: string): Card[][] => [...s.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => parseCards(m[1]!));
const cards = (s: string | undefined): Card[] => (s ? parseCards(s) : []);

// ---------- generic structure ----------
const GENERATED = DECK_GENERATORS.filter((d) => !d.id.startsWith('sample-'));
const draw = (id: string, n = 200): { code: string; instance: number; card: FlashCard }[] => {
  const gen = getDeckGenerator(id)!;
  const ts = templatesOf(id);
  return Array.from({ length: n }, (_, i) => {
    const code = ts[i % ts.length]!;
    return { code, instance: 1000 + i, card: gen.card(code, 1000 + i) };
  });
};
const cache = new Map<string, ReturnType<typeof draw>>();
const cards200 = (id: string) => {
  if (!cache.has(id)) cache.set(id, draw(id));
  return cache.get(id)!;
};

describe('generated decks: registry', () => {
  it('has every curriculum deck id that is a generator', () => {
    const ids = [
      'rank-hands', 'hand-names', 'winner-nlhe', 'winner-plo', 'winner-plo5', 'nuts-nlhe', 'nuts-plo',
      'outs-nlhe', 'outs-plo', 'odds-quick', 'pot-odds-quick', 'pl-max', 'open-fold-nlhe',
      'defend-nlhe', 'open-fold-plo', 'low-qualify', 'best-low', 'scoop-or-split',
    ];
    for (const id of ids) expect(GENERATED_DECK_IDS, id).toContain(id);
  });
});

describe.each(GENERATED.map((d) => d.id))('deck %s', (id) => {
  const gen = getDeckGenerator(id)!;
  it('has templates, and sample() is deterministic with no repeats', () => {
    const ts = templatesOf(id);
    expect(ts.length).toBeGreaterThan(1);
    expect(new Set(ts).size).toBe(ts.length);
    const a = gen.sample(7, 5);
    expect(gen.sample(7, 5)).toEqual(a);
    expect(new Set(a).size).toBe(a.length);
    for (const c of a) expect(ts).toContain(c);
  });
  it('200 cards build, round-trip through their code and are deterministic per instance', { timeout: 60_000 }, () => {
    for (const { code, instance, card } of cards200(id)) {
      expect(card.code).toBe(code);
      expect(card.deckId).toBe(id);
      expect(gen.card(code, instance)).toEqual(card);
      expect(card.prompt.text.length).toBeGreaterThan(5);
      expect(card.explain.length).toBeGreaterThan(5);
      const a = card.answer;
      if (a.kind === 'choice') {
        expect(a.choices.length).toBeGreaterThanOrEqual(2);
        expect(new Set(a.choices).size).toBe(a.choices.length);
        expect(a.answer).toBeGreaterThanOrEqual(0);
        expect(a.answer).toBeLessThan(a.choices.length);
      } else if (a.kind === 'order') {
        expect([...a.order].sort()).toEqual(a.items.map((_, i) => i));
      }
      // cards in a prompt are all distinct
      const shown = [...cards(card.prompt.board), ...(card.prompt.hole ?? []).flatMap(cards)];
      expect(new Set(shown).size, code).toBe(shown.length);
    }
  });
  it('rejects a bad code', () => {
    expect(() => gen.card(`${id}/no-such-template`)).toThrow();
  });
});

// ---------- independent answer checks ----------
const choiceOf = (c: FlashCard): string => {
  if (c.answer.kind !== 'choice') throw new Error('not a choice');
  return c.answer.choices[c.answer.answer]!;
};

describe('rank-hands, hand-names', () => {
  it('rank-hands: A/B and orderings match the naive ranker', () => {
    for (const { card } of cards200('rank-hands')) {
      const toks = tokens(card.prompt.text);
      if (card.answer.kind === 'choice') {
        const [a, b] = toks as [Card[], Card[]];
        const want = cmpArr(rank5(a), rank5(b));
        expect(want).not.toBe(0);
        expect(choiceOf(card)).toBe(want > 0 ? 'Hand A' : 'Hand B');
      } else if (card.answer.kind === 'order') {
        const hands = card.answer.items.map((it) => tokens(it)[0]!);
        const order = hands.map((_, i) => i).sort((x, y) => cmpArr(rank5(hands[y]!), rank5(hands[x]!)));
        expect(card.answer.order).toEqual(order);
      }
    }
  });
  it('hand-names: the named category matches', () => {
    const names = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
    for (const { card } of cards200('hand-names')) {
      const h = tokens(card.prompt.text)[0]!;
      const r = rank5(h);
      const want = r[0] === 8 && r[1] === 12 ? 'Royal flush' : names[r[0]!];
      expect(choiceOf(card)).toBe(want);
    }
  });
});

describe('winner decks', () => {
  it.each([
    ['winner-nlhe', false],
    ['winner-plo', true],
    ['winner-plo5', true],
  ] as const)('%s: winner matches exhaustive brute force', (id, omaha) => {
    for (const { card } of cards200(id)) {
      const [a, b] = card.prompt.hole!.map(cards) as [Card[], Card[]];
      const board = cards(card.prompt.board);
      expect(a.length).toBe(id === 'winner-plo5' ? 5 : id === 'winner-plo' ? 4 : 2);
      const c = cmpArr(best(a, board, omaha), best(b, board, omaha));
      expect(choiceOf(card)).toBe(c > 0 ? 'Hand A' : c < 0 ? 'Hand B' : 'Split pot');
    }
  });
});

describe('nuts decks', () => {
  it.each([
    ['nuts-nlhe', false],
    ['nuts-plo', true],
  ] as const)('%s: the keyed holding is the best possible hand', (id, omaha) => {
    for (const { card } of cards200(id).slice(0, 60)) {
      const board = cards(card.prompt.board);
      const holdings = (card.answer as { choices: string[] }).choices.map((c) => tokens(c)[0]!);
      const vals = holdings.map((h) => best(h, board, omaha));
      const keyed = vals[(card.answer as { answer: number }).answer]!;
      for (const v of vals) expect(cmpArr(v, keyed) <= 0).toBe(true);
      expect(vals.filter((v) => cmpArr(v, keyed) === 0).length).toBe(1);
      // and nothing in the whole deck beats it
      const unseen = Array.from({ length: 52 }, (_, i) => i).filter((c) => !board.includes(c));
      for (const h of subsets(unseen, 2)) expect(cmpArr(best(h, board, omaha), keyed) <= 0).toBe(true);
    }
  });
});

describe('outs decks', () => {
  it.each([
    ['outs-nlhe', false],
    ['outs-plo', true],
  ] as const)('%s: the keyed count equals a brute-force count', (id, omaha) => {
    for (const { card } of cards200(id).slice(0, 80)) {
      const [hero, vil] = card.prompt.hole!.map(cards) as [Card[], Card[]];
      const board = cards(card.prompt.board);
      expect(cmpArr(best(hero, board, omaha), best(vil, board, omaha))).toBeLessThan(0);
      let outs = 0;
      for (let c = 0; c < 52; c++) {
        if ([...hero, ...vil, ...board].includes(c)) continue;
        if (cmpArr(best(hero, [...board, c], omaha), best(vil, [...board, c], omaha)) > 0) outs++;
      }
      expect(Number(choiceOf(card))).toBe(outs);
    }
  });
});

describe('number decks', () => {
  it('odds-quick: the keyed percentage is the combinatorial value', () => {
    const choose = (n: number, k: number) => {
      let r = 1;
      for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
      return r;
    };
    for (const { card } of cards200('odds-quick')) {
      const m = /^(\d+) outs.*?(one card|two cards)/.exec(card.prompt.text)!;
      const n = Number(m[1]);
      const u = card.prompt.game === 'nlhe' ? 47 : 45;
      const exact = m[2] === 'one card' ? n / u : 1 - choose(u - n, 2) / choose(u, 2);
      expect(choiceOf(card)).toBe(`${Math.round(exact * 100)}%`);
    }
    expect(toNumber(bothCards(20, 45))).toBeCloseTo(23 / 33, 9);
    expect(bothCards(9, 47)).toEqual(frac(378, 1081));
  });
  it('pot-odds-quick: bet / (pot + 2 bet)', () => {
    for (const { card } of cards200('pot-odds-quick')) {
      const m = /pot is \$(\d+)\. .* bets \$(\d+)/.exec(card.prompt.text)!;
      const pot = Number(m[1]);
      const bet = Number(m[2]);
      expect(choiceOf(card)).toBe(`${Math.round((bet / (pot + 2 * bet)) * 100)}%`);
    }
  });
  it('pl-max: bet faced + pot after calling', () => {
    for (const { code, card } of cards200('pl-max')) {
      const nums = card.prompt.text.match(/\d+(\.\d+)?/g)!.map(Number);
      let want: number;
      if (code.endsWith('first-in')) {
        const bb = nums[1]!; // Blinds sb/bb
        want = bb + (bb * 1.5 + bb);
      } else if (code.endsWith('facing-bet')) {
        const [pot, bet] = nums as [number, number];
        want = bet + (pot + bet + bet);
      } else if (code.endsWith('big-blind-limped')) {
        const bb = nums[1]!;
        want = bb + (bb * 2.5 + 0);
      } else {
        const bb = nums[1]!;
        const open = nums[2]!;
        const pot = bb / 2 + bb + open;
        want = open + (pot + (open - bb / 2));
      }
      expect(choiceOf(card)).toBe(String(want));
    }
  });
});

describe('preflop decks', () => {
  it('open-fold-nlhe: matches the math WP range text', () => {
    for (const { code, card } of cards200('open-fold-nlhe')) {
      const seat = code.split('/')[1] as ChartPosition;
      const [a, b] = parseCards(card.prompt.hole![0]!);
      const hi = Math.max(rk(a!), rk(b!));
      const lo = Math.min(rk(a!), rk(b!));
      const weights = parseRange(OPEN_RANGES[seat]);
      const w = weights[classId(hi, lo, st(a!) === st(b!))]!;
      expect(choiceOf(card)).toBe(w > 0 ? 'Raise' : 'Fold');
    }
  });
  it('defend-nlhe: 3-bet / call / fold match the math WP range text', () => {
    for (const { code, card } of cards200('defend-nlhe')) {
      const spot = code.split('/')[1] as DefendSpot;
      const [a, b] = parseCards(card.prompt.hole![0]!);
      const id = classId(Math.max(rk(a!), rk(b!)), Math.min(rk(a!), rk(b!)), st(a!) === st(b!));
      const d = DEFEND_RANGES[spot];
      const want = parseRange(d.threeBet)[id]! > 0 ? '3-bet' : parseRange(d.call)[id]! > 0 ? 'Call' : 'Fold';
      expect(choiceOf(card)).toBe(want);
    }
  });
  it('open-fold-plo: matches ploOpens', () => {
    for (const { code, card } of cards200('open-fold-plo')) {
      const [game, seat] = code.split('/').slice(1) as ['plo4' | 'plo5', 'UTG'];
      const hole = parseCards(card.prompt.hole![0]!);
      expect(hole.length).toBe(game === 'plo4' ? 4 : 5);
      expect(choiceOf(card)).toBe(ploOpens(game, seat, hole) ? 'Raise' : 'Fold');
    }
  });
});

describe('hi-lo decks', () => {
  it('low-qualify: yes/no and whose-low match the naive low', () => {
    for (const { code, card } of cards200('low-qualify')) {
      const board = cards(card.prompt.board);
      const lr = (c: Card) => (rk(c) === 12 ? 1 : rk(c) + 2);
      if (code.endsWith('board-can-make-low')) {
        const distinct = new Set(board.filter((c) => lr(c) <= 8).map(lr)).size;
        expect(choiceOf(card)).toBe(distinct >= 3 ? 'Yes' : 'No');
      } else if (code.endsWith('your-hand-makes-low')) {
        const hole = cards(card.prompt.hole![0]);
        expect(choiceOf(card)).toBe(lowOf(hole, board) ? 'Yes' : 'No');
      } else {
        const [a, b] = card.prompt.hole!.map(cards) as [Card[], Card[]];
        const la = lowOf(a, board);
        const lb = lowOf(b, board);
        const want = !la && !lb ? 'Nobody' : la && !lb ? 'Hand A' : !la ? 'Hand B' : cmpArr(la, lb!) < 0 ? 'Hand A' : cmpArr(la, lb!) > 0 ? 'Hand B' : 'A tie';
        expect(choiceOf(card)).toBe(want);
      }
    }
  });
  it('best-low: the keyed low is the naive best low', () => {
    for (const { code, card } of cards200('best-low')) {
      const board = cards(card.prompt.board);
      if (code.endsWith('your-low')) {
        expect(choiceOf(card)).toBe(lowStr(lowOf(cards(card.prompt.hole![0]), board)!));
      } else {
        const lows = card.prompt.hole!.map((h) => lowOf(cards(h), board)!);
        const bestIdx = lows.map((_, i) => i).sort((x, y) => cmpArr(lows[x]!, lows[y]!))[0]!;
        expect(choiceOf(card)).toBe(`Hand ${'ABC'[bestIdx]}`);
      }
    }
  });
  it('scoop-or-split: pot arithmetic over naive hi and lo winners', () => {
    for (const { card } of cards200('scoop-or-split')) {
      const holes = card.prompt.hole!.map(cards);
      const board = cards(card.prompt.board);
      const pot = 40 * holes.length;
      const hi = holes.map((h) => best(h, board, true));
      const topHi = hi.reduce((a, b) => (cmpArr(a, b) >= 0 ? a : b));
      const hiW = hi.map((v, i) => (cmpArr(v, topHi) === 0 ? i : -1)).filter((i) => i >= 0);
      const lows = holes.map((h) => lowOf(h, board));
      const q = lows.filter((l): l is number[] => !!l);
      const topLo = q.length ? q.reduce((a, b) => (cmpArr(a, b) <= 0 ? a : b)) : null;
      const loW = topLo ? lows.map((l, i) => (l && cmpArr(l, topLo) === 0 ? i : -1)).filter((i) => i >= 0) : [];
      let mine = 0;
      const hiPot = loW.length ? pot / 2 : pot;
      if (hiW.includes(0)) mine += hiPot / hiW.length;
      if (loW.includes(0)) mine += pot / 2 / loW.length;
      expect(choiceOf(card)).toBe(`$${Number.isInteger(mine) ? mine : mine.toFixed(2)}`);
    }
  });
});
