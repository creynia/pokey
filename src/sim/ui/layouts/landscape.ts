import type { Layout } from './types';

/** Felt viewBox 0 0 560 390; the 284 px rail sits beside it (simulator.md 5.3). */
export const LANDSCAPE: Layout = {
  id: 'landscape',
  w: 560,
  h: 390,
  plate: { w: 84, h: 44 },
  seats: {
    0: { x: 280, y: 350 },
    1: { x: 70, y: 270 },
    2: { x: 70, y: 90 },
    3: { x: 280, y: 36 },
    4: { x: 490, y: 90 },
    5: { x: 490, y: 270 },
  },
  reveal: { 0: 'above', 1: 'above', 2: 'right', 3: 'below', 4: 'left', 5: 'above' },
  button: {
    0: { x: 64, y: 0 },
    1: { x: 56, y: -26 },
    2: { x: 56, y: 26 },
    3: { x: 64, y: 0 },
    4: { x: -56, y: 26 },
    5: { x: -56, y: -26 },
  },
  board: { y: 150, card: { w: 48, h: 66 }, gap: 4 },
  pot: { x: 280, y: 132 },
  betTarget: { x: 280, y: 190 },
  betFraction: 0.45,
  betFractionBySeat: { 2: 0.3, 4: 0.3, 1: 0.35, 5: 0.35 },
  heroCards: { y: 226 },
  rim: { x: 12, y: 10, w: 536, h: 370, r: 160 },
};
