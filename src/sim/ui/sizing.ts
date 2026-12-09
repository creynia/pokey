// Bet sizing helpers (pure). Presets are exact fractions of the pot, snapped DOWN to the chip unit,
// never below the legal minimum nor above the legal maximum (decisions R1, R3).
import { CHIP_UNIT } from '../engine/types';
import type { AggressiveOption, Cents } from '../engine/types';
import type { SizePreset } from '../scene/types';

export type PresetKey = SizePreset;
export const NL_PRESETS: readonly PresetKey[] = [
  'min',
  'third',
  'half',
  'two-thirds',
  'pot',
  'all-in',
];
export const PL_PRESETS: readonly PresetKey[] = ['min', 'half', 'pot'];
const FRACTION: Partial<Record<PresetKey, [number, number]>> = {
  third: [1, 3],
  half: [1, 2],
  'two-thirds': [2, 3],
  pot: [1, 1],
};

export interface PresetTarget {
  key: PresetKey;
  to: Cents;
}

/**
 * The amount a preset means. `currentBet` is the amount to match (0 when opening); a fraction f
 * of the pot means `to = currentBet + f * (potTo - currentBet)`, where `potTo` is the engine's
 * pot-size total, so "pot" is exactly `potTo`.
 */
export function presetTo(
  key: PresetKey,
  agg: AggressiveOption,
  currentBet: Cents,
  unit: Cents = CHIP_UNIT,
): Cents {
  const clamp = (v: Cents) => Math.min(agg.maxTo, Math.max(agg.minTo, v));
  if (key === 'min') return agg.minTo;
  if (key === 'all-in') return agg.allInTo;
  if (key === 'pot') return clamp(agg.potTo);
  const [n, d] = FRACTION[key]!;
  const raw = currentBet + Math.floor(((agg.potTo - currentBet) * n) / d / unit) * unit;
  return clamp(Math.floor(raw / unit) * unit);
}

/** Preset chips for the game, in order, dropping ones that land on the same amount as an earlier one. */
export function presetTargets(
  structure: 'no-limit' | 'pot-limit',
  agg: AggressiveOption,
  currentBet: Cents,
  unit: Cents = CHIP_UNIT,
): PresetTarget[] {
  const keys = structure === 'no-limit' ? NL_PRESETS : PL_PRESETS;
  const out: PresetTarget[] = [];
  for (const key of keys) {
    const to = presetTo(key, agg, currentBet, unit);
    // all-in always stays (in PL it is not offered: max is the pot); drop duplicates of earlier chips.
    if (out.some((p) => p.to === to)) continue;
    out.push({ key, to });
  }
  return out;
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
