import { applyAction, legalActions, validateAction } from '../betting';
import { STAKES } from '../games';
import { dealHandState } from '../table';
import type {
  Action,
  Cents,
  ForcedDeal,
  GameId,
  HandState,
  SeatConfig,
  SeatIndex,
  TableConfig,
} from '../types';

export function config(game: GameId, seats: SeatIndex[], stakes = STAKES['0.5/1']): TableConfig {
  const cfg: SeatConfig[] = seats.map((seat) => ({
    seat,
    name: `P${seat}`,
    kind: seat === 0 ? 'hero' : 'bot',
    style: seat === 0 ? null : 'tag',
  }));
  return { game, stakes, chipUnit: 5, seats: cfg, botTopUpTo: 10000 };
}

/** Deals a hand with given stacks (by seat), a button, and an optional forced deal. */
export function deal(
  game: GameId,
  stacks: Partial<Record<SeatIndex, Cents>>,
  button: SeatIndex,
  forced?: ForcedDeal,
  seed = 1,
): HandState {
  const seats = Object.keys(stacks).map((k) => Number(k) as SeatIndex);
  return dealHandState(config(game, seats), seed, 1, button, stacks, forced).hand;
}

type Tok = string; // 'f' 'x' 'c' 'b300' 'r250' 'a' (all-in)
/** Plays tokens for whoever is to act; asserts each is legal. */
export function play(hand: HandState, toks: string): HandState {
  let h = hand;
  for (const t of toks.split(/\s+/).filter(Boolean)) {
    const seat = h.round.toAct;
    if (seat === null) throw new Error(`no one to act for ${t}`);
    const a = toAction(h, seat, t);
    const v = validateAction(h, a);
    if (!v.ok) throw new Error(`${t} by ${seat}: ${v.message}`);
    h = applyAction(h, a).hand;
  }
  return h;
}
export function toAction(h: HandState, seat: SeatIndex, t: Tok): Action {
  const type = { f: 'fold', x: 'check', c: 'call', b: 'bet', r: 'raise', a: 'raise' }[
    t.charAt(0)
  ] as Action['type'];
  if (t === 'a') {
    const la = legalActions(h, seat).aggressive!;
    return { seat, type: h.round.currentBet === 0 ? 'bet' : 'raise', to: la.allInTo };
  }
  return t.length > 1 ? { seat, type, to: Number(t.slice(1)) } : { seat, type };
}
export const totalChips = (h: HandState): Cents =>
  h.players.reduce((s, p) => s + p.stack + p.committedHand, 0);
