import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '../engine/types';
import { legalActions, presetTo, sizePresets } from '../engine';
import { tableViewFromHand } from './fromEngine';
import { presetTargets } from './sizing';
import { SEAT_INFO, sampleHand } from './sampleHand';

describe('tableViewFromHand (real engine)', () => {
  it('maps every game at every street: six seats, hero cards face up, others as backs', () => {
    for (const game of GAME_IDS)
      for (const target of ['preflop', 'flop', 'turn', 'river'] as const) {
        const hand = sampleHand(game, target);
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
    const hand = sampleHand('plo4', 'complete', 5);
    expect(hand.phase).toBe('complete');
    const v = tableViewFromHand(hand, { hero: 0, seats: SEAT_INFO });
    expect(v.seats.some((s) => (s.won ?? 0) > 0)).toBe(true);
    if (hand.result?.showdown) expect(v.seats.some((s) => s.handName && s.cards)).toBe(true);
    expect(v.seats.every((s) => s.bet === 0)).toBe(true);
  });
  it('the UI presets agree with the engine for the amounts both offer', () => {
    for (const game of ['nlhe', 'plo4'] as const) {
      const hand = sampleHand(game, 'flop');
      const l = legalActions(hand, 0);
      if (!l.aggressive) continue;
      const mine = presetTargets(
        game === 'nlhe' ? 'no-limit' : 'pot-limit',
        l.aggressive,
        hand.round.currentBet,
        hand.chipUnit,
      );
      for (const m of mine) expect(m.to).toBe(presetTo(hand, 0, m.key));
      expect(sizePresets(hand, 0).length).toBeGreaterThan(0);
    }
  });
});
