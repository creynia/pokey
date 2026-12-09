import { money } from './text';
import type { Cents } from '../engine/types';

/** "Pot $12.50" pill plus a pill per side pot, centred on (x, y). */
export function PotDisplay({
  x,
  y,
  pot,
  sidePots = [],
}: {
  x: number;
  y: number;
  pot: Cents;
  sidePots?: readonly Cents[];
}) {
  const items = [
    { k: 'pot', text: `Pot ${money(pot)}` },
    ...sidePots.map((s, i) => ({ k: `s${i}`, text: `Side ${money(s)}` })),
  ];
  const widths = items.map((it) => it.text.length * 6.6 + 16);
  const total = widths.reduce((a, b) => a + b, 0) + (items.length - 1) * 6;
  let cx = x - total / 2;
  return (
    <g
      class="sim-pot"
      role="group"
      aria-label={`Pot ${money(pot)}${sidePots.length ? `, side pots ${sidePots.map((s) => money(s)).join(', ')}` : ''}`}
    >
      {items.map((it, i) => {
        const w = widths[i]!;
        const left = cx;
        cx += w + 6;
        return (
          <g key={it.k} class={i === 0 ? 'sim-pot-main' : 'sim-pot-side'}>
            <rect x={left} y={y - 11} width={w} height={22} rx={11} class="sim-pot-pill" />
            <text x={left + w / 2} y={y + 4} text-anchor="middle" class="sim-pot-text">
              {it.text}
            </text>
          </g>
        );
      })}
    </g>
  );
}
