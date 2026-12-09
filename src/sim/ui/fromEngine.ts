// Adapter from the engine's HandState to the presentational TableView. Pure; the container and the
// gallery both use it so the table shows exactly what the engine holds (no mock data).
import { describeHand, potsOf, totalPot } from '../engine';
import type { Cents, HandState, SeatIndex } from '../engine/types';
import type { SeatView, TableView } from './view';

export interface SeatInfo {
  name: string;
  /** Displayed style ('Rock'); absent for the hero. */
  style?: string;
}
export interface ViewOptions {
  hero: SeatIndex;
  seats: Readonly<Partial<Record<SeatIndex, SeatInfo>>>;
  /** Show every hand face up (scene reveal, replay setting). */
  revealAll?: boolean;
  /** Seat whose turn it is (defaults to `hand.round.toAct`). */
  acting?: SeatIndex | null;
  /** Last action text per seat ('Raise to $3.50'). */
  actions?: Readonly<Partial<Record<SeatIndex, string>>>;
  /** Cards the scene highlights. */
  highlight?: readonly number[];
}

export function tableViewFromHand(hand: HandState, o: ViewOptions): TableView {
  const result = hand.result;
  const won: Partial<Record<SeatIndex, Cents>> = {};
  for (const a of result?.awards ?? [])
    a.winners.forEach((w, i) => {
      won[w] = (won[w] ?? 0) + (a.shares[i] ?? 0);
    });
  const streetBets = hand.players.reduce((s, p) => s + p.committedStreet, 0);
  const done = hand.phase === 'complete';
  const acting = o.acting === undefined ? hand.round.toAct : o.acting;
  const seats: SeatView[] = hand.players.map((p) => {
    const info = o.seats[p.seat] ?? { name: `Seat ${p.seat + 1}` };
    const shown = result?.hands[p.seat];
    const face =
      p.seat === o.hero || o.revealAll || (!!shown && result?.showdown) ? p.hole : undefined;
    return {
      seat: p.seat,
      name: info.name,
      style: info.style,
      stack: p.stack,
      bet: done ? 0 : p.committedStreet,
      status: p.status,
      hero: p.seat === o.hero,
      button: p.seat === hand.button,
      acting: !done && acting === p.seat,
      cards: face,
      holeCount: p.hole.length,
      plays: shown?.hiCards,
      action: o.actions?.[p.seat],
      won: won[p.seat],
      handName: shown ? describeHand({ value: shown.hi }) : undefined,
    };
  });
  // Layers only mean side pots once someone is all-in; mid-street commitments differ otherwise.
  const pots = hand.players.some((p) => p.status === 'all-in') ? potsOf(hand.players) : [];
  const side = pots.slice(1).map((p) => p.amount);
  const pot = done
    ? 0
    : side.length > 0
      ? (pots[0]?.amount ?? 0)
      : totalPot(hand.players) - streetBets;
  const heroShown = result?.hands[o.hero];
  return {
    game: hand.game,
    seats,
    board: hand.board,
    pot: done ? (result?.awards.reduce((s, a) => s + a.amount, 0) ?? 0) : pot,
    sidePots: done || side.length === 0 ? undefined : side,
    street:
      hand.phase === 'preflop' ||
      hand.phase === 'flop' ||
      hand.phase === 'turn' ||
      hand.phase === 'river'
        ? hand.phase
        : undefined,
    highlight: o.highlight,
    boardPlays: heroShown?.hiCards.filter((c) => hand.board.includes(c)),
  };
}
