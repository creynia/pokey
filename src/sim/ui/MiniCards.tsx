// A row of small face-up cards as one inline SVG (history rows, inline cards in step text).
import { Card } from './Card';
import { cardName } from '../engine';
import type { Card as CardId } from '../engine/types';

export function MiniCards({
  cards,
  w = 22,
  fourColor,
  label,
}: {
  cards: readonly CardId[];
  w?: number;
  fourColor?: boolean;
  label?: string;
}) {
  const h = Math.round(w * 1.4);
  const gap = 3;
  const total = cards.length * w + Math.max(0, cards.length - 1) * gap;
  return (
    <svg
      class="sim-mini"
      viewBox={`0 0 ${total} ${h}`}
      width={total}
      height={h}
      role="img"
      aria-label={label ?? cards.map(cardName).join(', ')}
    >
      {cards.map((c, i) => (
        <Card
          key={`${c}-${i}`}
          card={c}
          x={i * (w + gap)}
          y={0}
          w={w}
          h={h}
          fourColor={fourColor}
          decorative
        />
      ))}
    </svg>
  );
}
