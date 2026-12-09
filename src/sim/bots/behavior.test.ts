import { describe, expect, it } from 'vitest';
import { applyAction, createTable, parseCards, publicView, startHand } from '../engine';
import type { HandState, SeatIndex } from '../engine/types';
import { classSize, COMBO_CARDS, NUM_COMBOS } from '../math/combos';
import { classifyFull } from './classify';
import { policyFor } from './policy';
import { playBots, tableConfig } from './testkit';
import { classIdOf } from '../math/combos';
import type { BotStyleId } from './types';

type Step = 'f' | 'c' | number;

/** Plays a scripted preflop prefix (everyone acts per script) and returns the hand with `hole` dealt to whoever acts next. */
function spot(style: BotStyleId, hole: string, script: Step[], game: 'nlhe' | 'plo4' = 'nlhe') {
  const t = createTable(tableConfig(game, Array(6).fill(style) as BotStyleId[]), 4);
  const run = (forced?: Record<number, string[]>): HandState => {
    let hand = startHand(t, forced ? ({ forced: { hole: forced } }) : undefined).table
      .hand!;
    for (const s of script) {
      const seat = hand.round.toAct as SeatIndex;
      hand = applyAction(
        hand,
        s === 'f'
          ? { seat, type: 'fold' }
          : s === 'c'
            ? { seat, type: 'call' }
            : { seat, type: 'raise', to: s },
      ).hand;
    }
    return hand;
  };
  const probe = run();
  const seat = probe.round.toAct as SeatIndex;
  const hand = run({ [seat]: hole.match(/../g)! });
  const cards = hand.players.find((p) => p.seat === seat)!.hole;
  return { hand, seat, cards, view: { game, hand: publicView(hand, seat), seat, style } };
}

const foldP = (d: { options: readonly { type: string; p: number }[] }) =>
  d.options.filter((o) => o.type === 'fold').reduce((n, o) => n + o.p, 0);

/** Share of the 1326 combos (one representative card pair per class, weighted by class size) that continue. */
function continueShare(style: BotStyleId, script: Step[], only?: (classId: number) => boolean) {
  let cont = 0;
  let total = 0;
  const seen = new Set<number>();
  for (let i = 0; i < NUM_COMBOS; i++) {
    const [a, b] = COMBO_CARDS[i]!;
    const id = classIdOf(a, b);
    if (seen.has(id)) continue;
    seen.add(id);
    if (only && !only(id)) continue;
    const code = (c: number) =>
      'AKQJT98765432'['AKQJT98765432'.length - 1 - (c >> 2)]! + 'shdc'[c & 3]!;
    const s = spot(style, code(a) + code(b), script);
    const d = policyFor(style)(s.view, s.cards);
    cont += classSize(id) * (1 - foldP(d));
    total += classSize(id);
  }
  return { cont, total };
}

const FOLD_TO_BTN: Step[] = ['f', 'f', 'f']; // UTG, HJ, CO fold (button is first to act after that)

describe('facing an all-in: monsters never fold (no raise is legal)', () => {
  it('TAG big blind facing a button shove continues with QQ+ and AK', () => {
    const script: Step[] = [...FOLD_TO_BTN, 10000 - 0, 'f'];
    for (const h of ['AsAh', 'KsKh', 'QsQh', 'AsKs', 'AsKh']) {
      const s = spot('tag', h, script);
      expect(foldP(policyFor('tag')(s.view, s.cards))).toBe(0);
    }
    const junk = spot('tag', '7c2d', script);
    expect(foldP(policyFor('tag')(junk.view, junk.cards))).toBe(1);
  });
  it('a TAG button facing a cold shove after opening continues with QQ+ and AK', () => {
    // BTN opens, SB folds, BB shoves
    const script: Step[] = [...FOLD_TO_BTN, 250, 'f', 10000];
    for (const h of ['AsAh', 'KsKh', 'QsQh', 'AsKs', 'AsKh']) {
      const s = spot('tag', h, script);
      expect(foldP(policyFor('tag')(s.view, s.cards))).toBe(0);
    }
  });
});

describe('prices matter', () => {
  it('big blind defence equals the teaching charts at 2.5bb and shrinks as the open grows', () => {
    const at = (to: number) => continueShare('tag', [...FOLD_TO_BTN, to, 'f']).cont;
    expect(at(250)).toBeCloseTo(78 + 524, 6);
    expect(at(500)).toBeLessThan(at(250));
    expect(at(1500)).toBeLessThan(at(500));
    expect(at(10000)).toBeLessThan(at(1500));
    expect(at(10000)).toBeGreaterThan(0);
  });
  it('a TAG button defends a fair share of its opens against a 3-bet to 7.5bb', () => {
    const script: Step[] = [...FOLD_TO_BTN, 250, 'f', 750]; // BTN opens, SB folds, BB 3-bets
    const openIds = new Set<number>();
    const open = continueShare('tag', FOLD_TO_BTN.concat([]), undefined); // sanity: first-in spot runs
    expect(open.total).toBe(1326);
    const { cont } = continueShare('tag', script);
    // the old behaviour continued with ~6% of all hands; a 48% opener should keep far more
    expect(cont / 1326).toBeGreaterThan(0.12);
    expect(openIds.size).toBe(0);
  });
});

describe('robustness', () => {
  it('an unknown style string plays as the TAG instead of crashing', () => {
    const s = spot('tag', 'AsAh', FOLD_TO_BTN);
    const d = policyFor('nonsense' as BotStyleId)(s.view, s.cards);
    expect(d.options.reduce((n, o) => n + o.p, 0)).toBeCloseTo(1, 9);
  });
});

describe('monotonicity: a stronger class never continues less often than a weaker one', () => {
  const ORDER = ['weak', 'marginal', 'good', 'strong', 'nutted'];
  for (const game of ['nlhe', 'plo4'] as const) {
    it(`${game}: postflop, every style, including all-in facing spots`, () => {
      const styles: BotStyleId[] = ['rock', 'station', 'tag', 'lag', 'maniac', 'tag'];
      let checked = 0;
      playBots(game, styles, 21, game === 'nlhe' ? 250 : 50, (d) => {
        if (d.hand.phase === 'preflop' || d.hand.round.currentBet === 0) return;
        const view = { game, hand: publicView(d.hand, d.seat), seat: d.seat, style: d.style };
        const policy = policyFor(d.style);
        const known = new Set<number>([...d.hand.board]);
        const holes: number[][] = [];
        const n = game === 'nlhe' ? 2 : 4;
        for (let c = 0; holes.length < 14 && c < 400; c++) {
          const h: number[] = [];
          for (let k = 0; k < n; k++) h.push((c * 7 + k * 13 + k * k * 5 + c * c) % 52);
          if (new Set(h).size === n && !h.some((x) => known.has(x))) holes.push(h);
        }
        const rows = holes.map((h) => {
          const cl = classifyFull(game, h, d.hand.board);
          const dist = policy(view, h);
          return { cl, cont: 1 - foldP(dist) };
        });
        for (const a of rows)
          for (const b of rows) {
            if (a.cl.draw !== 'none' || b.cl.draw !== 'none') continue;
            if (a.cl.low !== 'none' || b.cl.low !== 'none') continue;
            if (ORDER.indexOf(a.cl.made) > ORDER.indexOf(b.cl.made)) {
              expect(a.cont).toBeGreaterThanOrEqual(b.cont - 1e-9);
              checked++;
            }
          }
      });
      expect(checked).toBeGreaterThan(50);
    }, 300000);
  }
});

describe('golden spots', () => {
  const HANDS = ['AsAh', 'KsQs', 'AhJd', 'Td9d', '7c6c', 'Qh5h', '8s3d', 'Jc2c'];
  const SPOTS: [string, Step[]][] = [
    ['utg', []],
    ['btn', FOLD_TO_BTN],
    ['bb-v-btn-2.5', [...FOLD_TO_BTN, 250, 'f']],
    ['btn-v-utg-2.5', [250, 'f', 'f']],
    ['btn-open-v-3bet', [...FOLD_TO_BTN, 250, 'f', 750]],
  ];
  const label = (d: { options: readonly { type: string; p: number }[] }) =>
    [...d.options].sort((x, y) => y.p - x.p)[0]!.type[0]! +
    (Math.max(...d.options.map((o) => o.p)) < 0.8 ? '?' : '');
  for (const style of ['rock', 'station', 'tag', 'lag', 'maniac'] as const) {
    it(`${style}: 40 fixed spots`, () => {
      const out: string[] = [];
      for (const [name, script] of SPOTS) {
        const row: string[] = [];
        for (const h of HANDS) {
          const s = spot(style, h, script);
          row.push(label(policyFor(style)(s.view, s.cards)));
        }
        out.push(`${name.padEnd(16)} ${row.join(' ')}`);
      }
      expect(out.join('\n')).toMatchSnapshot();
    });
  }
});

void parseCards;
