// Reading the public hand state the way a player at the table would: positions, who raised, how
// many limpers, the pot, legal options. Bots never see more than PublicHandState (R5).
import { legalActions } from '../engine';
import type {
  ActionRecord,
  Cents,
  LegalActions,
  PublicHandState,
  PublicPlayerState,
  SeatIndex,
} from '../engine/types';
import type { Position } from './types';

/** The engine's legalActions reads only chips and betting state, never hole cards or the runout. */
const legalCache = new WeakMap<PublicHandState, Map<SeatIndex, LegalActions>>();
export function legalOf(hand: PublicHandState, seat: SeatIndex): LegalActions {
  let m = legalCache.get(hand);
  if (!m) legalCache.set(hand, (m = new Map<SeatIndex, LegalActions>()));
  let l = m.get(seat);
  if (!l) m.set(seat, (l = legalActions(hand, seat)));
  return l;
}

export const bbOf = (hand: PublicHandState): Cents => hand.blindAmounts.bb;

export function playerOf(hand: PublicHandState, seat: SeatIndex): PublicPlayerState {
  const p = hand.players.find((x) => x.seat === seat);
  if (!p) throw new Error(`bots: seat ${seat} is not in the hand`);
  return p;
}

const EARLY: readonly Position[][] = [[], ['CO'], ['HJ', 'CO'], ['UTG', 'HJ', 'CO']];

/** Position names of every occupied seat (decisions: fewer seats drop UTG first; heads-up button = SB). */
const posCache = new WeakMap<PublicHandState, Map<SeatIndex, Position>>();
export function positionOf(hand: PublicHandState, seat: SeatIndex): Position {
  return positionsOf(hand).get(seat)!;
}
export function positionsOf(hand: PublicHandState): Map<SeatIndex, Position> {
  let c = posCache.get(hand);
  if (!c) posCache.set(hand, (c = computePositions(hand)));
  return c;
}
function computePositions(hand: PublicHandState): Map<SeatIndex, Position> {
  const seats = hand.players.map((p) => p.seat);
  const out = new Map<SeatIndex, Position>();
  out.set(hand.bb, 'BB');
  out.set(hand.sb, 'SB');
  out.set(hand.button, 'BTN'); // heads-up: the button posts the small blind and opens like the button
  // seats strictly between the big blind and the button, clockwise from the big blind
  const n = seats.length;
  const sorted = [...seats].sort((a, b) => a - b);
  const startIdx = sorted.indexOf(hand.bb);
  const mid: SeatIndex[] = [];
  for (let k = 1; k < n; k++) {
    const s = sorted[(startIdx + k) % n]!;
    if (s === hand.button || s === hand.sb) break;
    mid.push(s);
  }
  const names = EARLY[Math.min(3, mid.length)]!;
  mid.forEach((s, i) => out.set(s, names[i + names.length - mid.length]!));
  return out;
}

/** Postflop order rank: first to act = 0 (the seat after the button) … button = last. */
export function actingRank(hand: PublicHandState, seat: SeatIndex): number {
  const sorted = hand.players.map((p) => p.seat).sort((a, b) => a - b);
  const n = sorted.length;
  const b = sorted.indexOf(hand.button);
  const i = sorted.indexOf(seat);
  return (i - b - 1 + 2 * n) % n;
}

export const isAggressive = (a: ActionRecord): boolean => a.type === 'bet' || a.type === 'raise';

export interface PreflopInfo {
  raises: number; // bets/raises so far (the big blind is level 0)
  limpers: number; // calls before the first raise
  opener: SeatIndex | null;
  lastRaiser: SeatIndex | null;
  iRaised: boolean; // the viewer made a raise earlier in this round
  currentBet: Cents;
}

const infoCache = new WeakMap<PublicHandState, Map<SeatIndex, PreflopInfo>>();
export function preflopInfo(hand: PublicHandState, seat: SeatIndex): PreflopInfo {
  let m = infoCache.get(hand);
  if (!m) infoCache.set(hand, (m = new Map<SeatIndex, PreflopInfo>()));
  let i = m.get(seat);
  if (!i) m.set(seat, (i = computePreflopInfo(hand, seat)));
  return i;
}
function computePreflopInfo(hand: PublicHandState, seat: SeatIndex): PreflopInfo {
  let raises = 0;
  let limpers = 0;
  let opener: SeatIndex | null = null;
  let lastRaiser: SeatIndex | null = null;
  let iRaised = false;
  for (const a of hand.actions) {
    if (a.street !== 'preflop') continue;
    if (isAggressive(a)) {
      raises++;
      opener ??= a.seat;
      lastRaiser = a.seat;
      if (a.seat === seat) iRaised = true;
    } else if (a.type === 'call' && raises === 0) limpers++;
  }
  return { raises, limpers, opener, lastRaiser, iRaised, currentBet: hand.round.currentBet };
}

/** Total chips in the middle: everything committed this hand by everyone (including folded players). */
export const potOf = (hand: PublicHandState): Cents =>
  hand.players.reduce((n, p) => n + p.committedHand, 0);

export const liveOpponents = (hand: PublicHandState, seat: SeatIndex): number =>
  hand.players.filter((p) => p.seat !== seat && p.status !== 'folded').length;
