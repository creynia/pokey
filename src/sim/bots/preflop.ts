// Preflop policy: Hold'em from range tables (R8/R14), Omaha from score percentiles (4.3) and, for the
// TAG in PLO4/PLO5, the curriculum's points guide (R14).
import { GAMES } from '../engine/games';
import type {
  Card,
  Cents,
  GameId,
  LegalActions,
  PublicHandState,
  SeatIndex,
} from '../engine/types';
import { holeWeight } from './classRange';
import type { Intent } from './dist';
import { topPercent } from './omahaScore';
import { ploOpens } from '../math/ploPoints';
import type { BotStyle, Position, RaiseResponse } from './types';
import { actingRank, bbOf, playerOf, positionsOf, preflopInfo } from './view';

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Per-style sizing knobs (simulator 4.2): open size in bb, 3-bet multiple (in position, out). */
const SIZES: Record<
  BotStyle['id'],
  { open: number; sbOpen: number; threeIp: number; threeOop: number }
> = {
  rock: { open: 2.5, sbOpen: 3, threeIp: 3, threeOop: 4 },
  station: { open: 3, sbOpen: 3, threeIp: 3, threeOop: 4 },
  tag: { open: 2.5, sbOpen: 3, threeIp: 3, threeOop: 4 }, // R14
  lag: { open: 2.5, sbOpen: 3, threeIp: 3, threeOop: 4 },
  maniac: { open: 3.5, sbOpen: 4, threeIp: 4, threeOop: 4 },
};

/** NL: a raise that commits 40% or more of the chips behind becomes a shove. */
function shoveCheck(hand: PublicHandState, seat: SeatIndex, legal: LegalActions, to: Cents): Cents {
  const me = playerOf(hand, seat);
  const a = legal.aggressive;
  if (!a) return to;
  const total = me.stack + me.committedStreet;
  if (to - me.committedStreet >= 0.4 * me.stack && to >= 0.4 * total) return a.maxTo;
  return to;
}

const spotFor = (pos: Position, openerPos: Position | undefined): string => {
  if (pos === 'BB') return openerPos === 'BTN' || openerPos === 'SB' ? 'bb-vs-btn' : 'bb-vs-early';
  if (pos === 'SB') return 'sb-vs-open';
  return 'btn-vs-open'; // BTN, CO and HJ facing an earlier open
};

export function holdemPreflop(
  style: BotStyle,
  hand: PublicHandState,
  seat: SeatIndex,
  hole: readonly Card[],
  legal: LegalActions,
): Intent {
  const t = style.preflop;
  const positions = positionsOf(hand);
  const pos = positions.get(seat)!;
  const info = preflopInfo(hand, seat);
  const bb = bbOf(hand);
  const w = (text: string | undefined): number => (text ? holeWeight(text, hole[0]!, hole[1]!) : 0);
  const sz = SIZES[style.id];
  const a = legal.aggressive;
  const finish = (to: Cents): Cents => shoveCheck(hand, seat, legal, to);

  if (info.raises === 0) {
    const raiseP = pos === 'BB' && info.limpers === 0 ? 0 : w(t.open[pos]);
    const limpP = t.limp ? w(t.limp[pos]) : 0;
    const passive = Math.min(limpP, 1 - raiseP);
    const baseBB = (pos === 'SB' ? sz.sbOpen : sz.open) + info.limpers;
    return {
      raises: raiseP > 0 && a ? [{ to: finish(Math.round(baseBB * bb)), p: raiseP }] : [],
      passive,
    };
  }

  if (info.raises === 1) {
    const openerPos = info.opener === null ? undefined : positions.get(info.opener);
    const spot = spotFor(pos, openerPos);
    const resp: RaiseResponse = t.facingRaise[spot] ?? t.facingRaise['btn-vs-open'];
    const threeP = w(resp.threeBet);
    const callP = Math.min(w(resp.call), 1 - threeP);
    const ip =
      info.lastRaiser !== null && actingRank(hand, seat) > actingRank(hand, info.lastRaiser);
    const mult = ip ? sz.threeIp : sz.threeOop;
    const to = finish(Math.round(mult * info.currentBet));
    return { raises: threeP > 0 && a ? [{ to, p: threeP }] : [], passive: callP };
  }

  // facing a 3-bet or more
  if (info.raises === 2 && info.iRaised) {
    const fourP = w(t.fourBet);
    const callP = Math.min(w(t.callThreeBet), 1 - fourP);
    return {
      raises: fourP > 0 && a ? [{ to: finish(Math.round(2.2 * info.currentBet)), p: fourP }] : [],
      passive: callP,
    };
  }
  // cold facing a 3-bet, or any 4-bet and beyond: continue only with the 4-bet range
  const cont = w(t.fourBet);
  const jam = info.raises >= 3 ? 0 : cont * 0.5;
  return {
    raises: jam > 0 && a ? [{ to: finish(Math.round(2.2 * info.currentBet)), p: jam }] : [],
    passive: cont - jam,
  };
}

// ---------------- Omaha ----------------

const ramp = (limitPct: number, pct: number): number => clamp01((limitPct - pct) / 2 + 0.5);

const PLO_SEAT = new Set<Position>(['UTG', 'HJ', 'CO', 'BTN', 'SB']);

export function omahaPreflop(
  style: BotStyle,
  game: GameId,
  hand: PublicHandState,
  seat: SeatIndex,
  hole: readonly Card[],
  legal: LegalActions,
): Intent {
  const t = style.preflop;
  const pos = positionsOf(hand).get(seat)!;
  const info = preflopInfo(hand, seat);
  const pct = topPercent(game, hole);
  const a = legal.aggressive;
  const raiseTo = (frac: 'pot' | 'half'): Cents => {
    if (!a) return 0;
    if (frac === 'pot') return a.maxTo;
    return Math.max(
      a.minTo,
      Math.round(hand.round.currentBet + 0.5 * (a.potTo - hand.round.currentBet)),
    );
  };
  const hardTag = style.id === 'tag' && (game === 'plo4' || game === 'plo5') && PLO_SEAT.has(pos);

  if (info.raises === 0) {
    let raiseP: number;
    if (pos === 'BB' && info.limpers === 0) raiseP = 0;
    else if (hardTag) raiseP = ploOpens(game, pos as 'UTG', hole) ? 1 : 0;
    else raiseP = ramp(t.ploOpenPct[pos], pct);
    const passive = Math.min(t.limp ? ramp(t.ploCallPct, pct) : 0, 1 - raiseP);
    return { raises: raiseP > 0 && a ? [{ to: raiseTo('pot'), p: raiseP }] : [], passive };
  }
  const deep = info.raises >= 2;
  const reP = ramp(deep ? t.ploReraisePct * 0.5 : t.ploReraisePct, pct);
  const callP = Math.min(ramp(deep ? t.ploReraisePct * 1.5 : t.ploCallPct, pct), 1 - reP);
  const size = style.id === 'maniac' || style.id === 'lag' ? 'pot' : 'half';
  return { raises: reP > 0 && a ? [{ to: raiseTo(size), p: reP }] : [], passive: callP };
}

export const isOmaha = (game: GameId): boolean => GAMES[game].holeCards > 2;
