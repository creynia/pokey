// Real hands from the real engine for the gallery and the adapter tests: a six-seat table where
// every bot calls or checks, except seat 4, which bets half the pot when it can.
import {
  STAKES,
  applyAction,
  createTable,
  handRecordOf,
  legalActions,
  presetTo,
  startHand,
} from '../engine';
import type {
  Action,
  GameId,
  HandRecord,
  HandState,
  SeatIndex,
  TableConfig,
} from '../engine/types';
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

/**
 * Plays the table until it is the hero's turn on `target` (or the hand is complete). With
 * `facing`, seeds are tried until the hero faces a bet there (a real facing-a-raise spot).
 */
export function sampleHand(
  game: GameId,
  target: Target,
  seed = 11,
  facing = false,
): { hand: HandState; seed: number } {
  for (let s = seed; s < seed + 400; s++) {
    const hand = play(game, target, s);
    if (!facing || target === 'complete') return { hand, seed: s };
    if (hand.phase === target && hand.round.toAct === 0 && legalActions(hand, 0).toCall > 0)
      return { hand, seed: s };
  }
  throw new Error('no facing spot found');
}

function play(game: GameId, target: Target, seed: number): HandState {
  let hand = startHand(createTable(sampleConfig(game), seed)).table.hand!;
  let bet = false;
  for (let guard = 0; guard < 200; guard++) {
    if (hand.phase === 'complete') return hand;
    const seat = hand.round.toAct;
    if (seat === null) return hand;
    if (seat === 0 && hand.phase === target) return hand;
    const l = legalActions(hand, seat);
    let a: Action;
    const to = seat === 4 && l.aggressive && !bet ? presetTo(hand, seat, 'half') : null;
    if (to !== null && hand.phase !== 'preflop') {
      bet = true;
      a = { seat, type: l.aggressive!.type, to };
    } else if (l.canCheck) a = { seat, type: 'check' };
    else if (l.call > 0) a = { seat, type: 'call' };
    else a = { seat, type: 'fold' };
    hand = applyAction(hand, a).hand;
  }
  return hand;
}

/** The record of a played-out hand (hero checks and calls to the end), for replay frames. */
export function sampleRecord(game: GameId, seed = 11): HandRecord {
  const { hand } = sampleHand(game, 'complete', seed);
  return handRecordOf(sampleConfig(game), seed, hand);
}
