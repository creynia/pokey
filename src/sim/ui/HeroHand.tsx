// The hero's hole cards as a row under the felt (portrait). 2, 4 and 5 cards fit 360 px with margins.
import { Card } from './Card';
import type { Card as CardId } from '../engine/types';
import { timingFor } from './animation';
import type { Speed } from './animation';

/** Card size by count: portrait row (simulator.md 5.2) or on the landscape felt (5.3). */
export function cardsRowSize(
  n: number,
  where: 'row' | 'felt' | 'row-compact',
): { w: number; h: number; gap: number } {
  if (where === 'felt')
    return n >= 5
      ? { w: 44, h: 62, gap: 4 }
      : n === 4
        ? { w: 48, h: 68, gap: 5 }
        : { w: 54, h: 76, gap: 6 };
  if (where === 'row-compact')
    return n >= 5
      ? { w: 54, h: 76, gap: 4 }
      : n === 4
        ? { w: 58, h: 82, gap: 6 }
        : { w: 64, h: 90, gap: 6 };
  return n >= 5
    ? { w: 60, h: 84, gap: 4 }
    : n === 4
      ? { w: 64, h: 90, gap: 6 }
      : { w: 72, h: 100, gap: 8 };
}

export interface HeroHandProps {
  cards: readonly CardId[];
  /** 'Two pair, kings and sevens'; hi-lo adds 'Low: 7-5-3-2-A'. */
  handName?: string;
  lowName?: string;
  fourColor?: boolean;
  speed?: Speed;
  /** Shrinks the cards so the action bar stays visible on a 360x640 screen. */
  compact?: boolean;
  plays?: readonly CardId[];
  folded?: boolean;
  /** The count to leave room for before the deal (empty slots are not drawn: no jump). */
  placeholder?: number;
}

export function HeroHand({
  cards,
  handName,
  lowName,
  fourColor,
  speed = 'normal',
  compact,
  plays,
  folded,
  placeholder,
}: HeroHandProps) {
  const n = cards.length || placeholder || 2;
  const { w, h, gap } = cardsRowSize(n, compact ? 'row-compact' : 'row');
  const total = n * w + (n - 1) * gap;
  const t = timingFor(speed);
  const playsSet = plays ? new Set(plays) : null;
  return (
    <div class={`sim-hero${folded ? ' is-folded' : ''}`} data-testid="hero-hand">
      <p class="sim-hero-name" aria-live="polite">
        {handName ?? ' '}
        {lowName ? <span class="sim-hero-low"> · {lowName}</span> : null}
      </p>
      <svg
        class="sim-hero-cards"
        viewBox={`-2 -2 ${total + 4} ${h + 4}`}
        width={total + 4}
        height={h + 4}
        role="group"
        aria-label="Your cards"
        style={`max-width:100%;aspect-ratio:${total + 4}/${h + 4}`}
      >
        {cards.map((cd, i) => (
          <Card
            key={cd}
            card={cd}
            x={i * (w + gap)}
            y={0}
            w={w}
            h={h}
            fourColor={fourColor}
            plays={playsSet ? playsSet.has(cd) : undefined}
            durMs={t.cardDurMs}
            delayMs={i * t.dealMs}
          />
        ))}
      </svg>
    </div>
  );
}
