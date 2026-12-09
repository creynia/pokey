// The presentational model of the table (props in, callbacks out). The container (Simulator.tsx,
// integration) builds these from the engine's HandState/events; nothing here calls the engine.
import type { Card, Cents, GameId, PlayerStatus, SeatIndex, Street } from '../engine/types';

export type Speed = 'normal' | 'fast' | 'instant';

export interface SeatView {
  seat: SeatIndex;
  /** 'You', 'Rita'. */
  name: string;
  /** Displayed style, 'Rock' / 'Calling Station' / 'TAG'. Absent for the hero. */
  style?: string;
  stack: Cents;
  /** Chips in front of the seat on this street. */
  bet: Cents;
  status: PlayerStatus | 'sitting-out';
  hero?: boolean;
  button?: boolean;
  /** Its turn (the plate pulses). */
  acting?: boolean;
  /** Face-up cards (the hero's, scene reveals, showdown). Absent: backs are drawn. */
  cards?: readonly Card[];
  /** Cards dealt to the seat (backs shown when `cards` is absent and the seat has not folded). */
  holeCount: number;
  /** Cards of the five that play, after a showdown (the rest are marked as not playing). */
  plays?: readonly Card[];
  /** The last action as text: 'Raise to $3.50', 'Fold'. */
  action?: string;
  /** Pot share won at this hand's end. */
  won?: Cents;
  /** The seat's current best hand, 'Two pair, kings and sevens' (hero: on every street; others: at showdown). */
  handName?: string;
  /** Hi-lo games: the current best low, 'Low: 7-5-3-2-A'. */
  lowName?: string;
  /** A lesson scene points at this seat: drawn with a double dashed outline and named in the label. */
  highlighted?: boolean;
  /** 'Won $9 (high)', 'Won $4 (low)', 'Won $13 (both)'. */
  wonLabel?: string;
}

export interface TableView {
  game: GameId;
  seats: readonly SeatView[];
  board: readonly Card[];
  /** Main pot plus the bets in front of seats are NOT folded in: `pot` is chips already collected. */
  pot: Cents;
  /** Side pots, main excluded. */
  sidePots?: readonly Cents[];
  street?: Street;
  /** Cards (from the board or a hole) a scene highlights. */
  highlight?: readonly Card[];
  /** Board cards that play for the winning hand, after a showdown. */
  boardPlays?: readonly Card[];
}
