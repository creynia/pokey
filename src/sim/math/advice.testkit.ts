// Test scaffolding for the advice job: scripted hands from the real engine and a mock bot policy.
import { applyAction, legalActions, presetTo } from '../engine/betting';
import { parseCards } from '../engine/cards';
import { dealHandState, publicView } from '../engine/table';
import type {
  Action,
  Cents,
  GameId,
  HandState,
  PublicHandState,
  SeatConfig,
  SeatIndex,
  TableConfig,
} from '../engine/types';
import { classIdOf } from './combos';
import { ploPoints } from './ploPoints';
import type { ActionDistribution, AdviceRequest, BotView, PolicyFn } from './types';
import { vsRandomEquityNumber } from './vsRandom';
import { GAMES } from '../engine/games';

export function scenario(opts: {
  game: GameId;
  seats: SeatIndex[];
  button: SeatIndex;
  holes: Partial<Record<SeatIndex, string>>;
  board?: string;
  script: [SeatIndex, Action['type'], Cents?][];
  stack?: Cents;
}): { hand: HandState; pub: PublicHandState } {
  const seatCfg: SeatConfig[] = opts.seats.map((seat) => ({
    seat,
    name: `S${seat}`,
    kind: seat === 0 ? 'hero' : 'bot',
    style: seat === 0 ? null : 'tag',
  }));
  const config: TableConfig = {
    game: opts.game,
    stakes: { id: '0.5/1', sb: 50, bb: 100 },
    chipUnit: 5,
    seats: seatCfg,
    botTopUpTo: 10000,
  };
  const stacks: Partial<Record<SeatIndex, Cents>> = {};
  for (const s of opts.seats) stacks[s] = opts.stack ?? 10000;
  const holes: Record<number, string[]> = {};
  for (const [k, v] of Object.entries(opts.holes)) holes[Number(k)] = v!.split(' ');
  const forced = {
    hole: holes as Record<SeatIndex, string[]>,
    ...(opts.board ? { board: opts.board.split(' ') } : {}),
  };
  let { hand } = dealHandState(config, 1, 1, opts.button, stacks, forced);
  for (const [seat, type, to] of opts.script) {
    hand = applyAction(hand, { seat, type, ...(to !== undefined ? { to } : {}) }).hand;
  }
  return { hand, pub: publicView(hand, 0) };
}

/** Hero candidate set: every legal action plus pot-fraction bets. */
export function candidatesFor(pub: PublicHandState, hero: SeatIndex = 0): Action[] {
  const l = legalActions(pub, hero);
  const out: Action[] = [];
  if (l.canFold) out.push({ seat: hero, type: 'fold' });
  if (l.canCheck) out.push({ seat: hero, type: 'check' });
  else if (l.call > 0) out.push({ seat: hero, type: 'call' });
  if (l.aggressive) {
    const seen = new Set<number>();
    for (const p of ['min', 'half', 'pot'] as const) {
      const to = presetTo(pub, hero, p);
      if (to !== null && !seen.has(to)) {
        seen.add(to);
        out.push({ seat: hero, type: l.aggressive.type, to });
      }
    }
  }
  return out;
}

export function adviceReq(pub: PublicHandState, extra: Partial<AdviceRequest> = {}): AdviceRequest {
  const styles: Partial<Record<SeatIndex, string>> = {};
  for (const p of pub.players) if (p.seat !== 0) styles[p.seat] = 'tag';
  return { hand: pub, hero: 0, styles, candidates: candidatesFor(pub), seed: 11, ...extra };
}

/** A hand-strength score in [0,1] from public data: Hold'em vs-random equity, Omaha points. */
function strength(game: GameId, hole: readonly number[]): number {
  if (game === 'nlhe') return vsRandomEquityNumber(classIdOf(hole[0]!, hole[1]!));
  const pts = ploPoints(hole).total;
  return Math.max(0, Math.min(1, 0.3 + pts * 0.12));
}

/** A deterministic mock bot: bets or raises its good hands, calls medium ones, folds the rest. */
export const mockPolicy: PolicyFn = (view: BotView, hole): ActionDistribution => {
  const l = legalActions(view.hand, view.seat);
  const s = strength(view.game, hole);
  const options: { type: Action['type']; to?: Cents; p: number }[] = [];
  const agg = l.aggressive;
  const aggTo = agg ? presetTo(view.hand, view.seat, 'half') : null;
  if (l.toCall === 0) {
    const pBet = agg && aggTo !== null ? (s > 0.6 ? 0.7 : s > 0.5 ? 0.2 : 0.05) : 0;
    if (pBet > 0) options.push({ type: agg!.type, to: aggTo!, p: pBet });
    options.push({ type: 'check', p: 1 - pBet });
  } else {
    const pRaise = agg && aggTo !== null ? (s > 0.7 ? 0.3 : 0.02) : 0;
    const pCall = s > 0.55 ? 0.9 - pRaise : s > 0.45 ? 0.35 : 0.08;
    if (pRaise > 0) options.push({ type: agg!.type, to: aggTo!, p: pRaise });
    options.push({ type: 'call', p: pCall });
    options.push({ type: 'fold', p: Math.max(0, 1 - pRaise - pCall) });
  }
  const total = options.reduce((a, o) => a + o.p, 0);
  return { options: options.map((o) => ({ ...o, p: o.p / total })) };
};

/** Folds `foldP` of the time and calls otherwise, whatever the cards. */
export function flatPolicy(foldP: number): PolicyFn {
  return (view) => {
    const l = legalActions(view.hand, view.seat);
    if (l.toCall === 0) return { options: [{ type: 'check', p: 1 }] };
    return {
      options: [
        { type: 'fold', p: foldP },
        { type: 'call', p: 1 - foldP },
      ],
    };
  };
}

export const holeCount = (g: GameId): number => GAMES[g].holeCards;
export { parseCards };

/** Every legal option equally likely, whatever the cards: a range-preserving policy. */
export const uniformPolicy: PolicyFn = (view) => {
  const l = legalActions(view.hand, view.seat);
  const opts: { type: Action['type']; to?: Cents; p: number }[] = [];
  if (l.canFold) opts.push({ type: 'fold', p: 1 });
  if (l.canCheck) opts.push({ type: 'check', p: 1 });
  if (l.call > 0) opts.push({ type: 'call', p: 1 });
  if (l.aggressive) opts.push({ type: l.aggressive.type, to: l.aggressive.minTo, p: 1 });
  return { options: opts.map((o) => ({ ...o, p: 1 / opts.length })) };
};
