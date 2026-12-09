import { describe, expect, it } from 'vitest';
import { legalActions, sizePresets } from './betting';
import { createTable, startHand } from './table';
import { handRecordOf, replayHand } from './log';
import { config, deal, play } from './__tests__/helpers';
import type { GameId, SeatIndex } from './types';

/** Table-driven oracle: hand scripts with the legal set expected after each (>= 60 rows). */
const STACKS6 = { 0: 10000, 1: 10000, 2: 10000, 3: 10000, 4: 10000, 5: 10000 };
const six = (game: GameId): ReturnType<typeof deal> => deal(game, STACKS6, 3);

interface Row {
  name: string;
  game: GameId;
  script: string;
  seat: SeatIndex;
  toCall: number;
  minTo?: number;
  maxTo?: number;
  potTo?: number;
  canCheck?: boolean;
  noAggressive?: boolean;
}

const rows: Row[] = [];
// Family A: preflop opens facing the first raiser's response (seat 1 after seat 0 opens to o).
for (const o of [200, 250, 300, 350, 500, 1000, 2500, 5000]) {
  rows.push({
    name: `nlhe open ${o}: seat 1 min-raise`,
    game: 'nlhe',
    script: `r${o}`,
    seat: 1,
    toCall: o,
    minTo: 2 * o - 100,
    maxTo: 10000,
    potTo: 3 * o + 150,
  });
}
for (const o of [200, 250, 300, 350]) {
  for (const game of ['plo4', 'plo5', 'plo8', 'plo5-8'] as const) {
    rows.push({
      name: `${game} open ${o}: seat 1 pot-limit`,
      game,
      script: `r${o}`,
      seat: 1,
      toCall: o,
      minTo: 2 * o - 100,
      maxTo: Math.min(3 * o + 150, 10000),
      potTo: 3 * o + 150,
    });
  }
}
// Family B: limp rounds and the big blind option.
for (const game of ['nlhe', 'plo4'] as const) {
  rows.push({
    name: `${game} UTG`,
    game,
    script: '',
    seat: 0,
    toCall: 100,
    minTo: 200,
    maxTo: game === 'nlhe' ? 10000 : 350,
  });
  rows.push({
    name: `${game} after one limp`,
    game,
    script: 'c',
    seat: 1,
    toCall: 100,
    minTo: 200,
  });
  rows.push({
    name: `${game} small blind completes`,
    game,
    script: 'c c c c',
    seat: 4,
    toCall: 50,
    minTo: 200,
  });
  rows.push({
    name: `${game} big blind option`,
    game,
    script: 'c c c c c',
    seat: 5,
    toCall: 0,
    canCheck: true,
    minTo: 200,
    maxTo: game === 'nlhe' ? 10000 : 700,
  });
  rows.push({
    name: `${game} flop after six limps: first to act is seat 4`,
    game,
    script: 'c c c c c x',
    seat: 4,
    toCall: 0,
    canCheck: true,
    minTo: 100,
    maxTo: game === 'nlhe' ? 9900 : 600,
  });
  rows.push({
    name: `${game} 3-bet`,
    game,
    script: 'r300 r900',
    seat: 2,
    toCall: 900,
    minTo: 1500,
  });
  rows.push({
    name: `${game} 4-bet`,
    game,
    script: 'r300 r900 r2700',
    seat: 3,
    toCall: 2700,
    minTo: 4500,
  });
  rows.push({
    name: `${game} fold to button`,
    game,
    script: 'f f f',
    seat: 3,
    toCall: 100,
    minTo: 200,
  });
  rows.push({
    name: `${game} SB facing open`,
    game,
    script: 'r300 f f f',
    seat: 4,
    toCall: 250,
    minTo: 500,
  });
  rows.push({
    name: `${game} BB facing open`,
    game,
    script: 'r300 f f f f',
    seat: 5,
    toCall: 200,
    minTo: 500,
  });
}
for (const x of [700, 900, 1000, 1500, 2000]) {
  for (const game of ['nlhe', 'plo4'] as const) {
    if (game === 'plo4' && x > 1050) continue;
    rows.push({
      name: `${game} 3-bet to ${x}`,
      game,
      script: `r300 r${x}`,
      seat: 2,
      toCall: x,
      minTo: 2 * x - 300,
      potTo: 3 * x + 450,
    });
  }
}
// Family C: flop bets (pot 600 after six limps; seat 4 bets b, seat 5 to act).
for (const b of [100, 200, 300, 450, 600]) {
  rows.push({
    name: `nlhe flop bet ${b}: next player`,
    game: 'nlhe',
    script: `c c c c c x b${b}`,
    seat: 5,
    toCall: b,
    minTo: 2 * b,
    maxTo: 9900,
    potTo: b + (600 + b) + b,
  });
  rows.push({
    name: `plo4 flop bet ${b}: pot raise`,
    game: 'plo4',
    script: `c c c c c x b${b}`,
    seat: 5,
    toCall: b,
    minTo: 2 * b,
    maxTo: Math.min(3 * b + 600, 9900),
    potTo: 3 * b + 600,
  });
}

describe('betting oracle table', () => {
  it('has at least 60 rows', () => {
    expect(rows.length).toBeGreaterThanOrEqual(60);
  });
  it.each(rows)('$name', (r) => {
    const h = play(six(r.game), r.script);
    expect(h.round.toAct).toBe(r.seat);
    const l = legalActions(h, r.seat);
    expect(l.toCall).toBe(r.toCall);
    expect(l.canCheck).toBe(r.canCheck ?? false);
    expect(l.canFold).toBe(r.toCall > 0);
    if (r.noAggressive) expect(l.aggressive).toBeNull();
    else {
      expect(l.aggressive).not.toBeNull();
      if (r.minTo !== undefined) expect(l.aggressive!.minTo).toBe(r.minTo);
      if (r.maxTo !== undefined) expect(l.aggressive!.maxTo).toBe(r.maxTo);
      if (r.potTo !== undefined) expect(l.aggressive!.potTo).toBe(r.potTo);
    }
  });
});

describe('short stacks and everyone all-in', () => {
  it('a stack at or below the call gets call/fold only, flagged all-in', () => {
    const h = deal('nlhe', { 0: 10000, 1: 250, 2: 10000 }, 2);
    // button 2: sb 0, bb 1; seat 2 acts first and raises to 600
    const h2 = play(h, 'r600');
    const l = legalActions(h2, 0);
    expect(l.toCall).toBe(550);
    const l1 = legalActions(h2, 1);
    expect(l1.call).toBe(150);
    expect(l1.callIsAllIn).toBe(true);
    expect(l1.aggressive).toBeNull();
  });
  it('everyone all-in preflop runs out the board and returns the uncalled excess', () => {
    const h = play(deal('nlhe', { 0: 5000, 1: 2000, 2: 8000 }, 2), 'a c c');
    expect(h.phase).toBe('complete');
    const r = h.result!;
    expect(r.uncalled).toEqual({ seat: 2, amount: 3000 });
    expect(r.awards.reduce((s, a) => s + a.amount, 0)).toBe(12000);
  });
  it('a short big blind raise is incomplete, and with one active player left the board runs out', () => {
    const h = play(deal('plo4', { 0: 10000, 1: 500, 2: 10000 }, 2), 'r350 f r500');
    expect(h.round.toAct).toBe(2);
    expect(h.actions[h.actions.length - 1]!.incomplete).toBe(true);
    expect(legalActions(h, 2).toCall).toBe(150);
    expect(legalActions(h, 2).aggressive).toBeNull();
    const done = play(h, 'c');
    expect(done.phase).toBe('complete');
    expect(done.board).toHaveLength(5);
  });
  it('heads-up short big blind: the small blind is not asked to call or fold; the excess comes back', () => {
    const h = deal('nlhe', { 0: 10000, 1: 30 }, 0);
    expect(h.phase).toBe('complete');
    expect(h.result!.uncalled).toEqual({ seat: 0, amount: 20 });
    expect(h.result!.net[0]! + h.result!.net[1]!).toBe(0);
    expect(h.board).toHaveLength(5);
  });
  it('PL size presets are min / half / pot; All-in label survives a min == all-in dedup', () => {
    const h = deal('plo4', { 0: 10000, 1: 10000, 2: 10000 }, 2);
    expect(sizePresets(h, h.round.toAct!).map((x) => x.preset)).toEqual(['min', 'half', 'pot']);
    const n = deal('nlhe', { 0: 10000, 1: 10000, 2: 150 }, 2);
    expect(sizePresets(n, n.round.toAct!).map((x) => x.preset)).toContain('all-in');
  });
  it('rejects off-unit stacks, an unfinished hand, and actions on the wrong street segment', () => {
    expect(() => deal('nlhe', { 0: 1503, 1: 10000 }, 0)).toThrow();
    const t = createTable(config('nlhe', [0, 1]), 1);
    expect(() => startHand(startHand(t).table)).toThrow();
    const rec = handRecordOf(t.config, 1, startHand(t).table.hand!);
    expect(() => replayHand({ ...rec, actions: 'c x|x x' })).not.toThrow();
    expect(() => replayHand({ ...rec, actions: 'c|x x' })).toThrow();
  });
});
