import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 120_000 });
import { applyAction, legalActions, presetTo, validateAction } from './betting';
import { GAME_IDS } from './types';
import { deriveSeed, nextU32, seedRng } from './rng';
import { createTable, dealHandState, settleTable, startHand } from './table';
import {
  decodeActions,
  encodeActions,
  exportText,
  handRecordOf,
  replayHand,
  replaySteps,
} from './log';
import { dealDeck } from './deck';
import { parseCard } from './cards';
import { config } from './__tests__/helpers';
import type { Action, HandState, RngState, SeatIndex, TableState } from './types';

function randomAction(h: HandState, rng: { n: (k: number) => number }): Action {
  const seat = h.round.toAct!;
  const l = legalActions(h, seat);
  const roll = rng.n(10);
  if (l.aggressive && roll < 4) {
    const a = l.aggressive;
    const kind = rng.n(4);
    let to: number;
    if (kind === 0) to = a.maxTo;
    else if (kind === 1) to = a.minTo;
    else if (kind === 2) to = presetTo(h, seat, 'pot')!;
    else {
      const units = Math.floor((a.maxTo - a.minTo) / 5);
      to = Math.min(a.maxTo, a.minTo + rng.n(units + 1) * 5);
      if (to !== a.allInTo) to = Math.max(a.minTo, Math.floor(to / 5) * 5);
    }
    return { seat, type: h.round.currentBet === 0 ? 'bet' : 'raise', to };
  }
  if (l.toCall === 0) return { seat, type: 'check' };
  return { seat, type: roll < 8 ? 'call' : 'fold' };
}

const rngOf = (seed: number): { n: (k: number) => number } => {
  let r: RngState = seedRng(seed);
  return {
    n(k) {
      const [u, next] = nextU32(r);
      r = next;
      return u % k;
    },
  };
};

function playRandom(table: TableState, rng: { n: (k: number) => number }): HandState {
  const { table: t } = startHand(table);
  let h = t.hand!;
  const total = h.players.reduce((s, p) => s + p.stack + p.committedHand, 0);
  for (let i = 0; i < 200 && h.phase !== 'complete'; i++) {
    const a = randomAction(h, rng);
    expect(validateAction(h, a), JSON.stringify(a)).toEqual({ ok: true });
    h = applyAction(h, a).hand;
    const sum = h.players.reduce(
      (s, p) => s + p.stack + (h.phase === 'complete' ? 0 : p.committedHand),
      0,
    );
    expect(sum).toBe(total);
  }
  expect(h.phase).toBe('complete');
  return h;
}

describe('random hands: conservation and replay', () => {
  for (const game of GAME_IDS) {
    it(`${game}: 600 seeded hands conserve chips, stay on the 5c unit and replay byte-identically`, () => {
      const rng = rngOf(deriveSeed(99, game.length));
      let table = createTable(config(game, [0, 1, 2, 3, 4, 5]), 4242);
      for (let n = 0; n < 600; n++) {
        const h = playRandom(table, rng);
        const r = h.result!;
        expect(Object.values(r.net).reduce((a, b) => a + b, 0)).toBe(0);
        for (const p of h.players) {
          expect(p.stack % 5, 'unit').toBe(0);
          expect(p.stack).toBe(p.startStack + r.net[p.seat]!);
        }
        const rec = handRecordOf(table.config, 4242, h);
        const back = replayHand(rec).hand;
        expect(JSON.stringify(back.result)).toBe(JSON.stringify(r));
        expect(JSON.stringify(back)).toBe(JSON.stringify(h));
        expect(encodeActions(back)).toBe(rec.actions);
        table = settleTable({ ...table, handNo: h.handNo, button: h.button }, h);
      }
    });
  }
});

describe('table', () => {
  it('moves the button, tops bots up, never the hero, and skips a busted hero', () => {
    let t = createTable(config('nlhe', [0, 1, 2]), 7);
    const first = startHand(t);
    const b1 = first.table.button;
    t = { ...first.table, hand: null, stacks: { 0: 3000, 1: 500, 2: 10000 } };
    const second = startHand(t);
    expect(second.table.button).toBe(((b1 + 1) % 3) as SeatIndex);
    expect(second.table.stacks[0]).toBe(3000);
    expect(second.table.stacks[1]).toBe(10000);
    expect(second.table.handNo).toBe(2);
    const busted = startHand({ ...second.table, hand: null, stacks: { 0: 0, 1: 10000, 2: 10000 } });
    expect(busted.table.hand!.players.map((p) => p.seat)).toEqual([1, 2]);
  });
  it('needs two funded seats', () => {
    const t = createTable(config('nlhe', [0, 1]), 1);
    expect(() =>
      startHand({ ...t, stacks: { 0: 0, 1: 0 }, config: { ...t.config, botTopUpTo: 0 } }),
    ).toThrow();
  });
  it('the deck depends only on (seed, hand number), not on actions', () => {
    const t = createTable(config('plo4', [0, 1, 2, 3]), 55);
    const a = startHand(t).table.hand!;
    const b = startHand(t).table.hand!;
    expect(a.players.map((p) => p.hole)).toEqual(b.players.map((p) => p.hole));
    expect(a.runout).toEqual(b.runout);
    const c = startHand({ ...startHand(t).table, hand: null }).table.hand!; // next hand differs
    expect(c.runout).not.toEqual(a.runout);
  });
});

describe('forced decks', () => {
  it('fills forced slots, shuffles the rest, and rejects duplicates and bad counts', () => {
    const forced = { hole: { 0: ['As', 'Ad'], 1: ['Ks', 'Kd'] }, board: ['2c', '3c', '4c'] };
    const [d] = dealDeck(seedRng(1), [1, 0], 2, forced);
    expect(d.hole[0]).toEqual(['As', 'Ad'].map(parseCard));
    expect(d.board.slice(0, 3)).toEqual(['2c', '3c', '4c'].map(parseCard));
    expect(new Set([...d.hole[0]!, ...d.hole[1]!, ...d.board]).size).toBe(9);
    expect(() => dealDeck(seedRng(1), [0, 1], 2, { hole: { 0: ['As', 'As'] } })).toThrow();
    expect(() => dealDeck(seedRng(1), [0, 1], 2, { hole: { 0: ['As'] } })).toThrow();
    expect(() => dealDeck(seedRng(1), [0, 1], 2, { hole: { 3: ['As', 'Kd'] } })).toThrow();
    expect(() => dealDeck(seedRng(1), [0, 1], 2, { board: [] })).toThrow();
  });
  it('is stable: free slots do not depend on which are forced elsewhere only through the shuffle of the remainder', () => {
    const [a] = dealDeck(seedRng(9), [0, 1], 2);
    const [b] = dealDeck(seedRng(9), [0, 1], 2);
    expect(a).toEqual(b);
  });
});

describe('showdowns and results', () => {
  const forced = {
    hole: { 0: ['As', 'Ad'], 1: ['Ks', 'Kd'] },
    board: ['2c', '7d', '9h', '3s', '4d'],
  };
  const table = { ...createTable(config('nlhe', [0, 1]), 3), button: 1 as SeatIndex };
  const start = startHand(table, { forced }).table.hand!;
  it('plays heads-up to showdown: events, result and text export', () => {
    const rec = handRecordOf(table.config, 3, start, forced);
    const withActs = { ...rec, actions: 'r300 r900 c|b1000 c|x x|x x' };
    const { states, events } = replaySteps(withActs);
    const last = states[states.length - 1]!;
    expect(last.phase).toBe('complete');
    expect(last.result!.showdown).toBe(true);
    const all = events.flat().map((e) => e.type);
    expect(all.filter((t) => t === 'street')).toHaveLength(3);
    expect(all[all.length - 1]).toBe('hand-end');
    expect(all).toContain('reveal');
    const text = exportText(withActs);
    expect(text).toContain('*** HOLE CARDS ***');
    expect(text).toContain('*** SUMMARY ***');
    expect(decodeActions(withActs.actions)).toHaveLength(9);
  });
  it('fold-out returns the uncalled bet and does not show', () => {
    const rec = { ...handRecordOf(table.config, 3, start, forced), actions: 'r300 f' };
    const h = replayHand(rec);
    const r = h.hand.result!;
    expect(r.showdown).toBe(false);
    expect(Object.keys(r.hands)).toHaveLength(0);
    expect(r.uncalled).toEqual({ seat: 0, amount: 200 });
    expect(r.net[0]).toBe(100);
    expect(r.net[1]).toBe(-100);
  });
  it('a record with an illegal action throws on replay', () => {
    const rec = { ...handRecordOf(table.config, 3, start, forced), actions: 'x' };
    expect(() => replayHand(rec)).toThrow();
  });
  it('all-in preflop runs the board out with every street event, then splits an exact tie', () => {
    const t = { ...createTable(config('nlhe', [0, 1]), 3), button: 1 as SeatIndex };
    const f = {
      hole: { 0: ['As', 'Kd'], 1: ['Ac', 'Kh'] },
      board: ['2c', '7d', '9h', '3s', '4d'],
    };
    const h0 = startHand({ ...t, stacks: { 0: 1000, 1: 1000 } }, { forced: f }).table.hand!;
    const rec = { ...handRecordOf(t.config, 3, h0, f), actions: 'r1000 c' };
    const { hand, events } = replayHand(rec);
    expect(events.filter((e) => e.type === 'street')).toHaveLength(3);
    expect(hand.result!.awards[0]!.winners).toHaveLength(2);
    expect(hand.result!.net).toEqual({ 0: 0, 1: 0 });
  });
});

describe('random stacks: side pots, short blinds, uneven all-ins', () => {
  for (const game of GAME_IDS) {
    it(`${game}: 500 hands with random stacks keep every invariant`, () => {
      const rng = rngOf(deriveSeed(5, game.length));
      for (let n = 1; n <= 500; n++) {
        const count = 2 + rng.n(5);
        const seats = ([0, 1, 2, 3, 4, 5] as SeatIndex[]).slice(0, count);
        const stacks: Partial<Record<SeatIndex, number>> = {};
        for (const s of seats) stacks[s] = (1 + rng.n(400)) * 5;
        const cfg = config(game, seats);
        let h = dealHandState(cfg, 9, n, seats[rng.n(count)]!, stacks).hand;
        const total = Object.values(stacks).reduce((a, b) => a + b, 0);
        for (let i = 0; i < 300 && h.phase !== 'complete'; i++) {
          const a = randomAction(h, rng);
          expect(validateAction(h, a)).toEqual({ ok: true });
          h = applyAction(h, a).hand;
        }
        expect(h.phase).toBe('complete');
        expect(h.players.reduce((s, p) => s + p.stack, 0)).toBe(total);
        const r = h.result!;
        const awarded = r.awards.reduce((s, a) => s + a.amount, 0);
        const pot = h.players.reduce((s, p) => s + p.committedHand, 0);
        expect(awarded).toBe(pot);
        for (const a of r.awards) expect(a.shares.reduce((x, y) => x + y, 0)).toBe(a.amount);
        const rec = handRecordOf(cfg, 9, h);
        expect(JSON.stringify(replayHand(rec).hand)).toBe(JSON.stringify(h));
      }
    });
  }
});

describe('export text', () => {
  it('writes header, seats, streets and summary in dollars', () => {
    const t = { ...createTable(config('plo8', [0, 1, 2]), 12), button: 0 as SeatIndex };
    const h = startHand(t).table.hand!;
    const rec = { ...handRecordOf(t.config, 12, h), actions: 'r350 f f' };
    const text = exportText(rec);
    expect(text).toMatch(/^pokey Hand #12-1: PLO Hi-Lo \(\$0\.50\/\$1\)/);
    expect(text).toContain('raises to $3.50');
    expect(text).toContain('Uncalled bet');
    expect(text).toMatch(/\+\$1\.50/);
  });
});
