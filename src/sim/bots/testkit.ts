// Test harness (not shipped by the app): plays all-bot tables through the real engine.
import {
  applyAction,
  createTable,
  publicView,
  startHand,
  settleTable,
  validateAction,
  STAKES,
  seedRng,
} from '../engine';
import type {
  Action,
  GameId,
  HandState,
  RngState,
  SeatConfig,
  SeatIndex,
  TableState,
} from '../engine/types';
import { CHIP_UNIT } from '../engine/types';
import { decide } from './policy';
import type { BotStyleId } from './types';
import type { ActionDistribution } from '../math/types';

export interface Decision {
  game: GameId;
  hand: HandState;
  seat: SeatIndex;
  style: BotStyleId;
  dist: ActionDistribution;
  action: Action;
}

export function tableConfig(game: GameId, styles: readonly BotStyleId[]) {
  const seats: SeatConfig[] = styles.map((s, i) => ({
    seat: i as SeatIndex,
    name: `${s}${i}`,
    kind: 'bot',
    style: s,
  }));
  return {
    game,
    stakes: STAKES['0.5/1'],
    chipUnit: CHIP_UNIT,
    seats,
    botTopUpTo: 10000,
  };
}

/** Plays `hands` hands; calls `onDecision` before each action is applied. Throws on any illegal action. */
export function playBots(
  game: GameId,
  styles: readonly BotStyleId[],
  seed: number,
  hands: number,
  onDecision?: (d: Decision) => void,
  onHandEnd?: (hand: HandState) => void,
): TableState {
  let table = createTable(tableConfig(game, styles), seed);
  const rngs: RngState[] = styles.map((_, i) => seedRng(seed * 31 + i + 1));
  for (let h = 0; h < hands; h++) {
    table = startHand(table).table;
    let hand = table.hand!;
    let guard = 0;
    while (hand.phase !== 'complete' && hand.round.toAct !== null) {
      if (guard++ > 200) throw new Error('runaway hand');
      const seat = hand.round.toAct;
      const style = styles[seat]!;
      const hole = hand.players.find((p) => p.seat === seat)!.hole;
      const view = { game, hand: publicView(hand, seat), seat, style };
      const d = decide(view, hole, rngs[seat]!);
      rngs[seat] = d.rng;
      const v = validateAction(hand, d.action);
      if (!v.ok) throw new Error(`illegal ${JSON.stringify(d.action)}: ${v.message}`);
      onDecision?.({ game, hand, seat, style, dist: d.dist, action: d.action });
      hand = applyAction(hand, d.action).hand;
    }
    onHandEnd?.(hand);
    table = settleTable(table, hand);
  }
  return table;
}
