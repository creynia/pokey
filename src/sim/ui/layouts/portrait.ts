import type { Layout } from './types';

/** Reference 360×640 CSS px; felt viewBox 0 0 360 440 (simulator.md 5.2). */
export const PORTRAIT: Layout = {
  id: 'portrait',
  w: 360,
  h: 440,
  plate: { w: 84, h: 44 },
  seats: {
    0: { x: 180, y: 404 },
    1: { x: 48, y: 318 },
    2: { x: 48, y: 128 },
    3: { x: 180, y: 40 },
    4: { x: 312, y: 128 },
    5: { x: 312, y: 318 },
  },
  reveal: { 0: 'above', 1: 'above', 2: 'above', 3: 'below', 4: 'above', 5: 'above' },
  button: {
    0: { x: 64, y: -6 },
    1: { x: 56, y: -22 },
    2: { x: 56, y: 22 },
    3: { x: 64, y: 4 },
    4: { x: -56, y: 22 },
    5: { x: -56, y: -22 },
  },
  board: { y: 176, card: { w: 52, h: 72 }, gap: 4 },
  pot: { x: 180, y: 160 },
  betTarget: { x: 180, y: 210 },
  betFraction: 0.45,
  betFractionBySeat: { 2: 0.3, 4: 0.3 },
  heroCards: null,
  rim: { x: 14, y: 14, w: 332, h: 412, r: 150 },
};
