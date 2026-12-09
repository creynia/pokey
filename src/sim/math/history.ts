// Rebuilding the hand from what the hero can see: a synthetic engine HandState (dummy cards for
// everyone but the hero) replayed action by action, so the advice can ask each bot's policy what it
// would have done at every past decision. Only public information goes in (PublicHandState, R5).
import { applyAction } from '../engine/betting';
import { dealHandState, publicView } from '../engine/table';
import { cardCode } from '../engine/cards';
import { FULL_DECK } from '../engine/cards';
import type {
  Card,
  HandState,
  PublicHandState,
  SeatConfig,
  SeatIndex,
  TableConfig,
} from '../engine/types';
import { GAMES } from '../engine/games';
import type { BotView } from './types';

export interface ReplayedHand {
  /** state[i] is the hand just before pub.actions[i]; `now` is after all of them. */
  before: HandState[];
  now: HandState;
}

/** Cards not in `taken`, in deck order. */
export function freeCards(taken: ReadonlySet<Card>): Card[] {
  return FULL_DECK.filter((c) => !taken.has(c));
}

/** Replays the public action list on a synthetic hand (hero's real hole, dummy holes elsewhere). */
export function replayPublic(pub: PublicHandState): ReplayedHand {
  const holeN = GAMES[pub.game].holeCards;
  const taken = new Set<Card>([...pub.board, ...pub.viewerHole]);
  const free = freeCards(taken);
  let k = 0;
  const holes: Record<number, string[]> = {};
  const stacks: Partial<Record<SeatIndex, number>> = {};
  const seats: SeatConfig[] = [];
  for (const p of pub.players) {
    stacks[p.seat] = p.startStack;
    seats.push({ seat: p.seat, name: `S${p.seat}`, kind: 'bot', style: null });
    if (p.seat === pub.viewer) holes[p.seat] = pub.viewerHole.map(cardCode);
    else {
      holes[p.seat] = free.slice(k, k + holeN).map(cardCode);
      k += holeN;
    }
  }
  const config: TableConfig = {
    game: pub.game,
    stakes: { id: '0.5/1', sb: pub.blindAmounts.sb, bb: pub.blindAmounts.bb },
    chipUnit: pub.chipUnit,
    seats,
    botTopUpTo: 0,
  };
  const { hand } = dealHandState(config, 0, pub.handNo, pub.button, stacks, {
    hole: holes,
    ...(pub.board.length > 0 ? { board: pub.board.map(cardCode) } : {}),
  });
  const before: HandState[] = [];
  let h = hand;
  for (const rec of pub.actions) {
    before.push(h);
    h = applyAction(h, {
      seat: rec.seat,
      type: rec.type,
      ...(rec.to !== undefined ? { to: rec.to } : {}),
    }).hand;
  }
  return { before, now: h };
}

/** A copy of `h` with hole cards replaced for the given seats. */
export function withHoles(h: HandState, holes: ReadonlyMap<SeatIndex, readonly Card[]>): HandState {
  return {
    ...h,
    players: h.players.map((p) => (holes.has(p.seat) ? { ...p, hole: holes.get(p.seat)! } : p)),
  };
}

/** What a bot at `seat` sees in `h`. */
export function botView(h: HandState, seat: SeatIndex, style: string): BotView {
  return { game: h.game, hand: publicView(h, seat), seat, style };
}

/** 6-max position names, fewer seats drop from the front. */
export type PositionName = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB';
export function positionOf(
  seatsInHand: readonly SeatIndex[],
  button: SeatIndex,
  seat: SeatIndex,
): PositionName | null {
  const n = seatsInHand.length;
  if (n < 2) return null;
  const order = [...seatsInHand].sort((a, b) => a - b);
  const start = order.findIndex((s) => s > button);
  const clockwise = start < 0 ? order : [...order.slice(start), ...order.slice(0, start)];
  // clockwise from the seat after the button: SB, BB, then the rest, button last
  const names: PositionName[] = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
  const used = names.slice(6 - n);
  // `used` runs UTG-first; the seat after the button is SB.
  const bySeat = new Map<SeatIndex, PositionName>();
  if (n === 2) {
    bySeat.set(button, 'BTN');
    bySeat.set(clockwise[0]!, 'BB');
    return bySeat.get(seat) ?? null;
  }
  clockwise.forEach((s, i) => {
    // i = 0 SB, 1 BB, 2.. UTG ... BTN (last)
    const name = i === 0 ? 'SB' : i === 1 ? 'BB' : used[i - 2]!;
    bySeat.set(s, name);
  });
  return bySeat.get(seat) ?? null;
}
