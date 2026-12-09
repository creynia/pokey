import './sim.css';
// SVG playing cards. Suits are drawn paths (never emoji-prone glyphs); ranks are plain text.
import { cardName } from '../engine';
import type { Card as CardId, Suit } from '../engine/types';

const RANK_TEXT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'] as const;

const SUIT_PATH: Record<Suit, string> = {
  0: 'M50 4C50 4 6 38 6 62a21 21 0 0 0 38 12c-1 12-6 18-14 22h40c-8-4-13-10-14-22a21 21 0 0 0 38-12C94 38 50 4 50 4Z',
  1: 'M50 92C18 66 4 50 4 32a22 22 0 0 1 46-8 22 22 0 0 1 46 8c0 18-14 34-46 60Z',
  2: 'M50 4 92 50 50 96 8 50Z',
  3: 'M50 4a21 21 0 0 0-14 36 21 21 0 1 0 10 38c-1 10-5 15-12 18h32c-7-3-11-8-12-18a21 21 0 1 0 10-38A21 21 0 0 0 50 4Z',
};

export function SuitShape(p: {
  suit: Suit;
  x: number;
  y: number;
  size: number;
  fourColor?: boolean;
}) {
  return (
    <path
      d={SUIT_PATH[p.suit]}
      class={`sim-suit sim-suit-${SUIT_NAME[p.suit][0]}${p.fourColor ? ' is-four' : ''}`}
      transform={`translate(${p.x} ${p.y}) scale(${p.size / 100})`}
    />
  );
}

export interface CardProps {
  /** 0..51; omit (or faceDown) for a back. */
  card?: CardId;
  x: number;
  y: number;
  w: number;
  h: number;
  faceDown?: boolean;
  fourColor?: boolean;
  /** Deal animation: delay and duration in ms (0 = none; instant mode passes 0). */
  delayMs?: number;
  durMs?: number;
  /** After a showdown: whether this card is one of the five that play. */
  plays?: boolean;
  highlight?: boolean;
  /** Name when face down ("Rita's card 1"). */
  slotLabel?: string;
  /** Decorative (inside a labelled group): no role. */
  decorative?: boolean;
}

/**
 * A card at (x, y). The index sits in the top-left corner and is large enough that 4 and 5 card
 * Omaha hands stay readable at 360 px: the rank takes 40% of the width on narrow cards.
 */
export function Card(p: CardProps) {
  const { x, y, w, h } = p;
  const dur = p.durMs ?? 0;
  const anim =
    dur > 0 ? { style: `animation-delay:${p.delayMs ?? 0}ms;animation-duration:${dur}ms` } : {};
  const cls = `sim-card${dur > 0 ? ' is-anim' : ''}${p.plays === false ? ' is-out' : ''}${p.highlight ? ' is-hl' : ''}`;
  const rx = Math.max(4, w * 0.09);
  const aria = p.decorative ? { 'aria-hidden': 'true' as const } : { role: 'img' as const };
  if (p.faceDown || p.card === undefined) {
    return (
      <g
        class={`${cls} sim-card-back`}
        {...aria}
        aria-label={p.decorative ? undefined : (p.slotLabel ?? 'Face-down card')}
        {...anim}
      >
        <rect x={x} y={y} width={w} height={h} rx={rx} class="sim-card-back-body" />
        <rect
          x={x + 3}
          y={y + 3}
          width={w - 6}
          height={h - 6}
          rx={Math.max(2, rx - 2)}
          class="sim-card-back-inner"
        />
        <path
          class="sim-card-back-lines"
          d={`M${x + 3} ${y + h * 0.35}l${w - 6} ${h * 0.3}M${x + 3} ${y + h * 0.65}l${w - 6} ${-h * 0.3}`}
        />
      </g>
    );
  }
  const suit = (p.card & 3) as Suit;
  const rankText = RANK_TEXT[p.card >> 2]!;
  // Big index: the rank fills the upper-left, the suit pip sits under it, a large suit fills the rest.
  const fs = w * (rankText.length > 1 ? 0.44 : 0.52);
  const pip = w * 0.3;
  const name = cardName(p.card);
  return (
    <g
      class={cls}
      {...aria}
      aria-label={
        p.decorative
          ? undefined
          : `${name}${p.plays === undefined ? '' : p.plays ? ', plays' : ", doesn't play"}`
      }
      {...anim}
    >
      <rect x={x} y={y} width={w} height={h} rx={rx} class="sim-card-body" />
      <text
        x={x + w * 0.07}
        y={y + fs * 0.9}
        font-size={fs}
        class={`sim-rank sim-suit-${SUIT_NAME[suit][0]}${p.fourColor ? ' is-four' : ''}`}
      >
        {rankText}
      </text>
      <SuitShape suit={suit} x={x + w * 0.1} y={y + fs * 1.0} size={pip} fourColor={p.fourColor} />
      <SuitShape
        suit={suit}
        x={x + w * 0.42}
        y={y + h - w * 0.62}
        size={w * 0.52}
        fourColor={p.fourColor}
      />
    </g>
  );
}

export function CardSlot({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={Math.max(4, w * 0.09)}
      class="sim-slot"
      aria-hidden="true"
    />
  );
}
