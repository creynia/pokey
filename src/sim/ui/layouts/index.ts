import { LANDSCAPE } from './landscape';
import { PORTRAIT } from './portrait';
import type { Layout, LayoutId, Pt } from './types';
import type { SeatIndex } from '../../engine/types';

export { LANDSCAPE, PORTRAIT };
export type { Layout, LayoutId, Pt };
export const layoutFor = (id: LayoutId): Layout => (id === 'landscape' ? LANDSCAPE : PORTRAIT);

/** Where a seat's bet chips sit. */
export function betSpot(l: Layout, seat: SeatIndex): Pt {
  const s = l.seats[seat];
  const f = l.betFractionBySeat?.[seat] ?? l.betFraction;
  return { x: s.x + (l.betTarget.x - s.x) * f, y: s.y + (l.betTarget.y - s.y) * f };
}

/** x of the first of `n` equal cards of width `w` with `gap`, centred on `cx`. */
export const rowStart = (cx: number, n: number, w: number, gap: number): number =>
  cx - (n * w + (n - 1) * gap) / 2;
