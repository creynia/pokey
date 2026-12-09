// One seat: plate (name, stack, style), hole cards (backs, or faces at showdown), action label.
import { Card } from './Card';
import { seatLabel, money } from './text';
import type { Layout } from './layouts';
import type { SeatView } from './view';
import type { Timing } from './animation';

const BACK = { w: 18, h: 26, off: 6 };
const SHOW = { w: 28, h: 40, off: 14 };

export interface SeatProps {
  seat: SeatView;
  layout: Layout;
  fourColor?: boolean;
  timing: Timing;
  onSelect?: (seat: SeatView) => void;
}

const clip = (x: string, n: number) => (x.length > n ? `${x.slice(0, n - 1)}\u2026` : x);

export function Seat({ seat: s, layout, fourColor, timing, onSelect }: SeatProps) {
  const c = layout.seats[s.seat];
  const { w, h } = layout.plate;
  const left = c.x - w / 2;
  const top = c.y - h / 2;
  const folded = s.status === 'folded';
  const faces =
    s.cards && s.cards.length > 0 && !(folded && !s.hero && !s.handName) ? s.cards : null;
  const n = s.holeCount;
  const where = layout.reveal[s.seat];
  const showFaces = !s.hero || layout.id === 'landscape' ? faces : null; // the hero's own row is drawn by HeroHand/Felt
  const say = s.won ? (s.wonLabel ?? `Won ${money(s.won)}`) : (s.action ?? null);
  const playsSet = s.plays ? new Set(s.plays) : null;

  const cards: preact.JSX.Element[] = [];
  if (!s.hero && !folded && n > 0) {
    if (showFaces) {
      const total = SHOW.w + (showFaces.length - 1) * SHOW.off;
      let x0 = c.x - total / 2;
      let y0 = top - SHOW.h - 2;
      if (where === 'below') y0 = top + h + 2;
      if (where === 'right') {
        x0 = left + w + 4;
        y0 = c.y - SHOW.h / 2;
      }
      if (where === 'left') {
        x0 = left - 4 - total;
        y0 = c.y - SHOW.h / 2;
      }
      showFaces.forEach((cd, i) =>
        cards.push(
          <Card
            key={`f${cd}`}
            card={cd}
            x={x0 + i * SHOW.off}
            y={y0}
            w={SHOW.w}
            h={SHOW.h}
            fourColor={fourColor}
            plays={playsSet ? playsSet.has(cd) : undefined}
            durMs={timing.cardDurMs}
          />,
        ),
      );
    } else {
      const total = BACK.w + (n - 1) * BACK.off;
      const x0 = c.x - total / 2;
      for (let i = 0; i < n; i++)
        cards.push(
          <Card
            key={`b${i}`}
            x={x0 + i * BACK.off}
            y={top - BACK.h + 12}
            w={BACK.w}
            h={BACK.h}
            faceDown
            decorative
            durMs={timing.cardDurMs}
            delayMs={i * timing.dealMs}
          />,
        );
    }
  }

  // The badge sits on the edge away from the revealed cards (the top seat reveals below).
  const pillTop = where === 'below' ? top - 8 : top + h - 4;
  const interactive = !!onSelect;
  const body = (
    <>
      {s.highlighted ? (
        // A lesson highlight: a double dashed outline, so it never depends on colour alone.
        <g aria-hidden="true" class="sim-seat-highlight">
          <rect x={left - 5} y={top - 5} width={w + 10} height={h + 10} rx={14} />
          <rect x={left - 2} y={top - 2} width={w + 4} height={h + 4} rx={11} class="is-inner" />
        </g>
      ) : null}
      {interactive ? (
        // A tap target of at least 44 CSS px even when the felt is scaled down to 0.75.
        <rect x={left} y={top - 8} width={w} height={h + 16} fill="transparent" />
      ) : null}
      <rect
        x={left}
        y={top}
        width={w}
        height={h}
        rx={10}
        class={`sim-plate${s.acting ? ' is-acting' : ''}${folded ? ' is-folded' : ''}${s.hero ? ' is-hero' : ''}${s.won ? ' is-winner' : ''}`}
      />
      <text
        x={c.x}
        y={top + 16}
        text-anchor="middle"
        class={`sim-plate-name${say ? ' is-say' : ''}`}
        {...(say && say.length > 11
          ? { textLength: w - 16, lengthAdjust: 'spacingAndGlyphs' }
          : {})}
      >
        {clip(say ?? s.name, 16)}
      </text>{' '}
      <text x={c.x} y={top + 35} text-anchor="middle" class="sim-plate-stack">
        {s.status === 'all-in' && s.stack === 0 ? 'All-in' : money(s.stack)}
      </text>{' '}
      {s.style ? (
        <g aria-hidden="true">
          <rect
            x={left + 4}
            y={pillTop}
            width={Math.min(w - 8, s.style.length * 5.2 + 10)}
            height={12}
            rx={6}
            class="sim-style-pill"
          />
          <text x={left + 9} y={pillTop + 8.5} class="sim-style-text">
            {s.style}
          </text>
        </g>
      ) : null}
    </>
  );
  // The cards sit beside the plate, not inside the labelled control: their glyph text is not part
  // of the button's visible text (WCAG 2.5.3).
  return (
    <g class={`sim-seat sim-seat-${s.seat}`} data-seat={s.seat}>
      {cards}
      <g
        class={interactive ? 'sim-hit' : undefined}
        {...(interactive
          ? {
              role: 'button',
              tabIndex: 0,
              onClick: () => onSelect?.(s),
              onKeyDown: (e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect?.(s);
                }
              },
            }
          : { role: 'group' })}
        aria-label={seatLabel(s)}
      >
        {body}
      </g>
    </g>
  );
}
