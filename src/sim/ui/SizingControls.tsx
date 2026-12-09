// Preset chips (>= 44 px) and a stepped slider with - / + steppers (>= 44 px). Presets snap to
// the chip unit (R1); min, max and all-in are always reachable.
import { useId } from 'preact/hooks';
import type { AggressiveOption, Cents } from '../engine/types';
import { CHIP_UNIT } from '../engine/types';
import { PRESET_LABEL, money } from './text';
import { presetTargets, sliderStops } from './sizing';
import type { PresetKey } from './sizing';

export interface SizingControlsProps {
  agg: AggressiveOption;
  structure: 'no-limit' | 'pot-limit';
  /** The amount to match now (0 when opening). */
  currentBet: Cents;
  bb: Cents;
  value: Cents;
  onChange: (to: Cents) => void;
  unit?: Cents;
  /** Per-preset EV text for the rail ('+1.2 bb'); the sheet shows them in portrait. */
  evByPreset?: Partial<Record<PresetKey, string>>;
  layout?: 'bar' | 'rail';
  disabled?: boolean;
  /** A scene may allow only some sizes. */
  allowed?: readonly PresetKey[];
  highlight?: boolean;
}

export function SizingControls({
  agg,
  structure,
  currentBet,
  bb,
  value,
  onChange,
  unit = CHIP_UNIT,
  evByPreset,
  layout = 'bar',
  disabled,
  allowed,
  highlight,
}: SizingControlsProps) {
  const id = useId();
  const presets = presetTargets(structure, agg, currentBet, unit).filter(
    (p) => !allowed || allowed.includes(p.key),
  );
  const stops = sliderStops(agg, bb, [value, ...presets.map((p) => p.to)], unit);
  let idx = stops.indexOf(value);
  if (idx < 0)
    idx = stops.reduce(
      (best, s, i) => (Math.abs(s - value) < Math.abs(stops[best]! - value) ? i : best),
      0,
    );
  const set = (i: number) => onChange(stops[Math.max(0, Math.min(stops.length - 1, i))]!);
  const single = stops.length <= 1;
  const verb = agg.type === 'bet' ? 'Bet' : 'Raise to';
  return (
    <div
      class={`sim-sizing sim-sizing-${layout}${highlight ? ' is-hl' : ''}`}
      role="group"
      aria-label={`${verb} size`}
      data-testid="sizing"
    >
      <div class="sim-presets" role="group" aria-label="Size presets">
        {presets.map((p) => (
          <button
            key={p.key}
            type="button"
            class={`sim-chip${p.to === value ? ' is-selected' : ''}`}
            aria-pressed={p.to === value}
            disabled={disabled}
            data-preset={p.key}
            aria-label={`${p.key === 'all-in' ? 'All-in' : p.key === 'min' ? 'Minimum' : PRESET_LABEL[p.key] + (p.key === 'pot' ? '' : ' pot')}, ${money(p.to)}`}
            onClick={() => onChange(p.to)}
          >
            <span class="sim-chip-label">{PRESET_LABEL[p.key]}</span>
            <span class="sim-chip-sub">{money(p.to)}</span>
            {evByPreset?.[p.key] ? <span class="sim-chip-ev">{evByPreset[p.key]}</span> : null}
          </button>
        ))}
      </div>
      {single ? null : (
        <div class="sim-slider">
          <button
            type="button"
            class="sim-step"
            aria-label="Smaller bet"
            disabled={disabled || idx <= 0}
            onClick={() => set(idx - 1)}
          >
            {'−'}
          </button>
          <input
            id={id}
            type="range"
            min={0}
            max={stops.length - 1}
            step={1}
            value={idx}
            disabled={disabled}
            aria-label={`${verb} amount`}
            aria-valuetext={money(stops[idx]!)}
            onInput={(e) => set(Number(e.currentTarget.value))}
          />
          <button
            type="button"
            class="sim-step"
            aria-label="Bigger bet"
            disabled={disabled || idx >= stops.length - 1}
            onClick={() => set(idx + 1)}
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}
