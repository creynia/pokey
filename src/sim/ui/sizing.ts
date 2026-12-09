// Slider helpers (pure). The preset amounts come from the engine (`sizePresets`), never from here.
import { CHIP_UNIT } from '../engine/types';
import type { AggressiveOption, Cents } from '../engine/types';
import type { SizePreset } from '../scene/types';

export type PresetKey = SizePreset;
/** A preset chip: the engine's `sizePresets(hand, seat)` output (PL: min, 1/2, pot; NL adds 1/3, 2/3, all-in). */
export interface PresetTarget {
  preset: PresetKey;
  to: Cents;
}

/** Slider step: 0.1 bb below 10 bb, 0.5 bb up to 50 bb, 1 bb above; a multiple of the chip unit. */
export function stepAt(to: Cents, bb: Cents, unit: Cents = CHIP_UNIT): Cents {
  const raw = to < 10 * bb ? bb / 10 : to < 50 * bb ? bb / 2 : bb;
  return Math.max(unit, Math.round(raw / unit) * unit);
}

/** Every reachable slider position, ascending: the stepped grid plus min, max, all-in and the extra points. */
export function sliderStops(
  agg: AggressiveOption,
  bb: Cents,
  extra: readonly Cents[] = [],
  unit: Cents = CHIP_UNIT,
): Cents[] {
  const set = new Set<Cents>([
    agg.minTo,
    agg.maxTo,
    ...(agg.allInTo <= agg.maxTo ? [agg.allInTo] : []),
  ]);
  for (const e of extra) if (e >= agg.minTo && e <= agg.maxTo) set.add(e);
  let v = agg.minTo;
  while (v < agg.maxTo) {
    // First step lands on the grid of the current band so stops read round: 1.0, 1.1, ...
    const s = stepAt(v, bb, unit);
    v = Math.min(agg.maxTo, (Math.floor(v / s) + 1) * s);
    set.add(v);
  }
  return [...set].filter((x) => x >= agg.minTo && x <= agg.maxTo).sort((a, b) => a - b);
}
