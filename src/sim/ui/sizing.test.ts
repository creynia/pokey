import { describe, expect, it } from 'vitest';
import { sliderStops, stepAt } from './sizing';
import type { AggressiveOption } from '../engine/types';

// $1 big blind; flop bet into a $14.50 pot, opening: min $1, pot $14.50, all-in $97.50.
const OPEN: AggressiveOption = { type: 'bet', minTo: 100, maxTo: 9750, allInTo: 9750, potTo: 1450 };
// Facing a $10.50 bet into a $14.50 pot: potTo = B + P + toCall = 1050 + 1450 + 1050.
const RAISE: AggressiveOption = {
  type: 'raise',
  minTo: 2100,
  maxTo: 3550,
  allInTo: 9750,
  potTo: 3550,
};

describe('slider', () => {
  it('steps 0.1 bb below 10 bb, 0.5 bb to 50 bb, 1 bb above', () => {
    expect(stepAt(500, 100)).toBe(10);
    expect(stepAt(1500, 100)).toBe(50);
    expect(stepAt(6000, 100)).toBe(100);
  });
  it('always reaches the minimum, the maximum and all-in, in order, on the unit', () => {
    const stops = sliderStops(RAISE, 100);
    expect(stops[0]).toBe(RAISE.minTo);
    expect(stops).toContain(RAISE.maxTo);
    expect([...stops].sort((a, b) => a - b)).toEqual(stops);
    expect(stops.every((s) => s % 5 === 0)).toBe(true);
    const nl = sliderStops(OPEN, 100);
    expect(nl[nl.length - 1]).toBe(OPEN.allInTo);
  });
});
