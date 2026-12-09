import { describe, expect, it } from 'vitest';
import { presetTargets, presetTo, sliderStops, stepAt } from './sizing';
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

describe('presets', () => {
  it('snap down to the chip unit and stay inside [min, max]', () => {
    expect(presetTo('third', OPEN, 0)).toBe(480); // 1450/3 = 483.3 -> 480
    expect(presetTo('half', OPEN, 0)).toBe(725);
    expect(presetTo('two-thirds', OPEN, 0)).toBe(965); // 966.7 -> 965
    expect(presetTo('pot', OPEN, 0)).toBe(1450);
    expect(presetTo('all-in', OPEN, 0)).toBe(9750);
    for (const t of presetTargets('no-limit', OPEN, 0)) {
      expect(t.to % 5).toBe(0);
      expect(t.to).toBeGreaterThanOrEqual(OPEN.minTo);
      expect(t.to).toBeLessThanOrEqual(OPEN.maxTo);
    }
  });
  it('a raise preset is a fraction of the pot after calling, on top of the bet faced', () => {
    expect(presetTo('pot', RAISE, 1050)).toBe(3550);
    // half: 1050 + (3550 - 1050) / 2 = 2300
    expect(presetTo('half', RAISE, 1050)).toBe(2300);
    // never below the minimum raise
    expect(presetTo('third', RAISE, 1050)).toBe(2100);
  });
  it('no-limit offers min, 1/3, 1/2, 2/3, pot and all-in; pot-limit offers min, 1/2 and pot', () => {
    expect(presetTargets('no-limit', OPEN, 0).map((t) => t.key)).toEqual([
      'min',
      'third',
      'half',
      'two-thirds',
      'pot',
      'all-in',
    ]);
    const pl = presetTargets('pot-limit', { ...OPEN, maxTo: 1450 }, 0);
    expect(pl.map((t) => t.key)).toEqual(['min', 'half', 'pot']);
  });
  it('drops chips that land on the same amount', () => {
    const tiny: AggressiveOption = {
      type: 'bet',
      minTo: 100,
      maxTo: 150,
      allInTo: 150,
      potTo: 150,
    };
    const keys = presetTargets('no-limit', tiny, 0).map((t) => t.to);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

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
