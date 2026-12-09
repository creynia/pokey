// Real hands from the real engine for the gallery and the adapter tests: a six-seat table where
// every bot calls or checks, except seat 4 which raises once preflop and bets the flop.
import { STAKES, applyAction, createTable, legalActions, startHand } from '../engine';
import type { Action, GameId, HandState, SeatIndex, TableConfig } from '../engine/types';
import type { SeatInfo } from './fromEngine';

export const SEAT_INFO: Record<SeatIndex, SeatInfo> = {
  0: { name: 'You' },
  1: { name: 'Rita', style: 'Rock' },
  2: { name: 'Sam', style: 'TAG' },
  3: { name: 'Tom', style: 'Maniac' },
  4: { name: 'Uma', style: 'Station' },
  5: { name: 'Vic', style: 'LAG' },
};

export function sampleConfig(game: GameId): TableConfig {
  return {
    game,
    stakes: STAKES['0.5/1'],
    chipUnit: 5,
    botTopUpTo: 10000,
    seats: ([0, 1, 2, 3, 4, 5] as SeatIndex[]).map((seat) => ({
      seat,
      kind: seat === 0 ? ('hero' as const) : ('bot' as const),
      name: SEAT_INFO[seat].name,
      style: seat === 0 ? null : SEAT_INFO[seat].style!.toLowerCase(),
    })),
  };
}

export type Target = 'preflop' | 'flop' | 'turn' | 'river' | 'complete';

/** Plays the table until it is the hero's turn on `target` (or the hand is complete). */
export function sampleHand(game: GameId, target: Target, seed = 11): HandState {
  let hand = startHand(createTable(sampleConfig(game), seed)).table.hand!;
  let raised = false;
  for (let guard = 0; guard < 200; guard++) {
    if (hand.phase === 'complete') return hand;
    const seat = hand.round.toAct;
    if (seat === null) return hand;
    if (seat === 0 && hand.phase === target) return hand;
    const l = legalActions(hand, seat);
    let a: Action;
    if (!raised && seat === 4 && hand.phase === 'preflop' && l.aggressive) {
      raised = true;
      a = {
        seat,
        type: l.aggressive.type,
        to: Math.min(l.aggressive.maxTo, hand.blindAmounts.bb * 3),
      };
    } else if (l.canCheck) a = { seat, type: 'check' };
    else if (l.call > 0) a = { seat, type: 'call' };
    else a = { seat, type: 'fold' };
    hand = applyAction(hand, a).hand;
  }
  return hand;
}
