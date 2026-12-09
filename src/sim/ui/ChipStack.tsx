// A small stack of coins with an amount label. Decorative: the amount is also in the seat's name.
import { money } from './text';
import type { Cents } from '../engine/types';

const COIN_CLASS = ['c1', 'c2', 'c3', 'c4'];

/** Coins in the stack: 1 for a blind-size bet up to 4 for a big one (log scale of the amount). */
export function coinCount(amount: Cents, bb: Cents): number {
  const r = amount / Math.max(1, bb);
  return r < 2 ? 1 : r < 6 ? 2 : r < 20 ? 3 : 4;
}

export function ChipStack({
  x,
  y,
  amount,
  bb = 100,
  labelSide = 'right',
  label = true,
}: {
  x: number;
  y: number;
  amount: Cents;
  bb?: Cents;
  labelSide?: 'left' | 'right';
  label?: boolean;
}) {
  if (amount <= 0) return null;
  const n = coinCount(amount, bb);
  const dir = labelSide === 'right' ? 1 : -1;
  return (
    <g class="sim-chips" data-amount={amount} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y - i * 3}
          rx={8}
          ry={4}
          class={`sim-coin sim-coin-${COIN_CLASS[i]}`}
        />
      ))}
      {label ? (
        <text
          x={x + dir * 13}
          y={y + 4}
          text-anchor={dir > 0 ? 'start' : 'end'}
          class="sim-bet-text"
        >
          {money(amount)}
        </text>
      ) : null}
    </g>
  );
}
