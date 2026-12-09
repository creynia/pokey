import type { SeatIndex } from '../../engine/types';

export type LayoutId = 'portrait' | 'landscape';
export interface Pt {
  x: number;
  y: number;
}
export interface CardBox {
  w: number;
  h: number;
}
export interface Layout {
  id: LayoutId;
  /** Felt viewBox size. */
  w: number;
  h: number;
  /** Seat plate size and centres, indexed by seat (0 = hero). */
  plate: CardBox;
  seats: Record<SeatIndex, Pt>;
  /** Where a seat's showdown cards go relative to its plate. */
  reveal: Record<SeatIndex, 'above' | 'below' | 'left' | 'right'>;
  /** Dealer button offset from the plate centre, per seat. */
  button: Record<SeatIndex, Pt>;
  board: { y: number; card: CardBox; gap: number };
  pot: Pt;
  /** Where the bet chips of every seat go: this fraction of the way from the seat to `betTarget`. */
  betTarget: Pt;
  betFraction: number;
  /** Per-seat override of `betFraction` (side seats keep their bets clear of the pot pill). */
  betFractionBySeat?: Partial<Record<SeatIndex, number>>;
  /** Hero cards on the felt (landscape); portrait draws them in an HTML row under the felt. */
  heroCards: { y: number } | null;
  /** Felt rim: x, y, width, height, corner radius. */
  rim: { x: number; y: number; w: number; h: number; r: number };
}
