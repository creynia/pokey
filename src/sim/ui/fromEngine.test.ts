import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '../engine/types';
import {
  applyAction,
  createTable,
  legalActions,
  replaySteps,
  sizePresets,
  startHand,
  totalPot,
} from '../engine';
import { createEvClient } from '../worker';
import { adviceRequestFor } from './adviceRequest';
import { replayFramesFromRecord, tableViewFromHand } from './fromEngine';
import { SEAT_INFO, sampleConfig, sampleHand, sampleRecord } from './sampleHand';

describe('tableViewFromHand (real engine)', () => {
  it('maps every game at every street: six seats, hero cards face up, others as backs', () => {
    for (const game of GAME_IDS)
      for (const target of ['preflop', 'flop', 'turn', 'river'] as const) {
        const hand = sampleHand(game, target).hand;
        if (hand.phase === 'complete') continue;
        const v = tableViewFromHand(hand, { hero: 0, seats: SEAT_INFO });
        expect(v.seats).toHaveLength(6);
        const hero = v.seats.find((s) => s.hero)!;
        expect(hero.cards).toEqual(hand.players.find((p) => p.seat === 0)!.hole);
        expect(v.seats.filter((s) => !s.hero).every((s) => s.cards === undefined)).toBe(true);
        expect(v.board).toEqual(hand.board);
        expect(v.seats.filter((s) => s.acting)).toHaveLength(1);
      }
  });
  it('a showdown reveals live hands, names them and credits the winners', () => {
    const hand = sampleHand('plo4', 'complete', 5).hand;
    expect(hand.phase).toBe('complete');
    const v = tableViewFromHand(hand, { hero: 0, seats: SEAT_INFO });
    expect(v.seats.some((s) => (s.won ?? 0) > 0)).toBe(true);
    if (hand.result?.showdown) expect(v.seats.some((s) => s.handName && s.cards)).toBe(true);
    expect(v.seats.every((s) => s.bet === 0)).toBe(true);
  });
  it("names the hero's hand on every street after the flop, with the low in hi-lo games", () => {
    for (const target of ['flop', 'turn', 'river'] as const) {
      const hand = sampleHand('plo8', target).hand;
      if (hand.phase === 'complete') continue;
      const hero = tableViewFromHand(hand, { hero: 0, seats: SEAT_INFO }).seats.find(
        (s) => s.hero,
      )!;
      expect(hero.handName).toBeTruthy();
      if (hero.lowName) expect(hero.lowName).toMatch(/^Low: [A2-8](-[A2-8]){4}$/);
    }
    const pre = sampleHand('nlhe', 'preflop').hand;
    expect(
      tableViewFromHand(pre, { hero: 0, seats: SEAT_INFO }).seats[0]!.handName,
    ).toBeUndefined();
  });
  it('labels hi-lo winnings and rings the winning five', () => {
    for (let seed = 1; seed < 40; seed++) {
      const hand = sampleHand('plo8', 'complete', seed).hand;
      const v = tableViewFromHand(hand, { hero: 0, seats: SEAT_INFO });
      const winners = v.seats.filter((s) => s.won);
      expect(winners.length).toBeGreaterThan(0);
      expect(winners.every((s) => /^Won \$[\d.,]+( \((high|low|both)\))?$/.test(s.wonLabel!))).toBe(
        true,
      );
      if (hand.result?.showdown) {
        expect(v.boardPlays?.length ?? 0).toBeLessThanOrEqual(5);
        expect(winners.every((s) => (s.plays?.length ?? 0) >= 1)).toBe(true);
      }
    }
  });
  it('replay frames come from replaySteps: one per action plus the deal, all hands face up', () => {
    const record = sampleRecord('plo4', 7);
    const frames = replayFramesFromRecord(record, { hero: 0, seats: SEAT_INFO });
    expect(frames.length).toBe(replaySteps(record).states.length);
    expect(frames[0]!.caption).toMatch(/dealt/);
    expect(frames[frames.length - 1]!.caption).toMatch(/Hand over/);
    expect(frames[0]!.view.seats.every((s) => s.cards?.length === 4)).toBe(true);
    const withVerdict = replayFramesFromRecord(
      { ...record, verdicts: [{ i: 0, tier: 's', regretCbb: 120 }] },
      { hero: 0, seats: SEAT_INFO },
    );
    expect(withVerdict.filter((f) => f.verdict).length).toBeLessThanOrEqual(1);
  });
  it('the advice request carries every legal action and the engine presets, and the real job answers', async () => {
    const { hand, seed } = sampleHand('nlhe', 'flop', 11, true);
    const req = adviceRequestFor(
      hand,
      0,
      { 1: 'rock', 2: 'tag', 3: 'maniac', 4: 'station', 5: 'lag' },
      seed,
    );
    const l = legalActions(hand, 0);
    expect(req.candidates.some((c) => c.type === 'fold')).toBe(l.canFold);
    expect(req.candidates.filter((c) => c.to !== undefined).map((c) => c.to)).toEqual(
      sizePresets(hand, 0).map((p) => p.to),
    );
    expect(JSON.stringify(req)).not.toMatch(/runout/);
    const advice = await createEvClient({ mode: 'inthread' }).run('advice', req);
    expect(advice.done).toBe(true);
    expect(advice.options.length).toBeGreaterThan(1);
  }, 60000);
});

describe('pots and bets on the all-in street', () => {
  it('pots plus bets equal the money in at every action (three uneven all-ins)', () => {
    const t = createTable({ ...sampleConfig('nlhe'), botTopUpTo: 0 }, 7);
    t.stacks = { 0: 10000, 1: 1500, 2: 4000, 3: 7000, 4: 10000, 5: 10000 };
    let h = startHand(t).table.hand!;
    let i = 0;
    let sawSide = false;
    for (;;) {
      const v = tableViewFromHand(h, { hero: 0, seats: SEAT_INFO });
      const bets = v.seats.reduce((s, x) => s + x.bet, 0);
      const shown = v.pot + (v.sidePots ?? []).reduce((a, b) => a + b, 0) + bets;
      expect(shown, `step ${i}`).toBe(totalPot(h.players));
      if ((v.sidePots ?? []).length > 0) sawSide = true;
      if (h.phase === 'complete' || h.round.toAct === null || i++ > 40) break;
      const s = h.round.toAct;
      const l = legalActions(h, s);
      const a =
        [1, 2, 3].includes(s) && l.aggressive && h.phase === 'preflop'
          ? { seat: s, type: l.aggressive.type, to: l.aggressive.maxTo }
          : s === 5
            ? { seat: s, type: 'fold' as const }
            : l.canCheck
              ? { seat: s, type: 'check' as const }
              : { seat: s, type: 'call' as const };
      h = applyAction(h, a).hand;
    }
    expect(sawSide).toBe(true);
  });
  it('an uncalled shove is a bet, not a side pot', () => {
    const t = createTable({ ...sampleConfig('nlhe'), botTopUpTo: 0 }, 3);
    t.stacks = { 0: 10000, 1: 10000, 2: 10000, 3: 10000, 4: 10000, 5: 1500 };
    const h = startHand(t).table.hand!;
    const v = tableViewFromHand(h, { hero: 0, seats: SEAT_INFO });
    expect(v.sidePots).toBeUndefined();
  });
});
