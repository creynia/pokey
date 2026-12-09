// The SVG felt: six seats, board, pot, bets and the dealer button, laid out from layouts/*.
import { Card, CardSlot } from './Card';
import { ChipStack } from './ChipStack';
import { PotDisplay } from './PotDisplay';
import { Seat } from './Seat';
import { betSpot, layoutFor, rowStart } from './layouts';
import type { LayoutId } from './layouts';
import { boardDelayMs, timingFor } from './animation';
import type { Speed } from './animation';
import { cardsRowSize } from './HeroHand';
import { money } from './text';
import type { SeatView, TableView } from './view';
import type { SeatIndex } from '../engine/types';

export interface FeltProps {
  view: TableView;
  layout: LayoutId;
  fourColor?: boolean;
  speed?: Speed;
  /** Tap on a seat plate (opens the seat sheet). */
  onSeat?: (seat: SeatView) => void;
  /** Big blind in cents (sizes the coin stacks). */
  bb?: number;
  /** Short text for the felt's accessible name ("Flop, pot $12"). */
  label?: string;
}

export function Felt({
  view,
  layout: layoutId,
  fourColor,
  speed = 'normal',
  onSeat,
  bb = 100,
  label,
}: FeltProps) {
  const l = layoutFor(layoutId);
  const timing = timingFor(speed);
  const bc = l.board.card;
  const x0 = rowStart(l.w / 2, 5, bc.w, l.board.gap);
  const hl = new Set(view.highlight ?? []);
  const bplays = view.boardPlays ? new Set(view.boardPlays) : null;
  const hero = view.seats.find((s) => s.hero);
  const seated = new Map<SeatIndex, SeatView>(view.seats.map((s) => [s.seat, s]));
  const dealerSeat = view.seats.find((s) => s.button);
  const { rim } = l;
  return (
    <svg
      class={`sim-felt sim-felt-${l.id}${speed === 'instant' ? ' sim-instant' : ''}`}
      viewBox={`0 0 ${l.w} ${l.h}`}
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label={label ?? `Table, pot ${money(view.pot)}`}
      data-testid="felt"
    >
      <rect x={rim.x} y={rim.y} width={rim.w} height={rim.h} rx={rim.r} class="sim-felt-rim" />
      <rect
        x={rim.x + 8}
        y={rim.y + 8}
        width={rim.w - 16}
        height={rim.h - 16}
        rx={rim.r - 8}
        class="sim-felt-cloth"
      />

      {([0, 1, 2, 3, 4, 5] as SeatIndex[]).map((i) =>
        seated.has(i) ? null : (
          <rect
            key={`e${i}`}
            x={l.seats[i].x - l.plate.w / 2}
            y={l.seats[i].y - l.plate.h / 2}
            width={l.plate.w}
            height={l.plate.h}
            rx={10}
            class="sim-plate-empty"
            aria-hidden="true"
          />
        ),
      )}

      <g role="group" aria-label={view.board.length ? 'Board' : 'Board, no cards yet'}>
        {Array.from({ length: 5 }, (_, i) => {
          const x = x0 + i * (bc.w + l.board.gap);
          const cd = view.board[i];
          return cd === undefined ? (
            <CardSlot key={`s${i}`} x={x} y={l.board.y} w={bc.w} h={bc.h} />
          ) : (
            <Card
              key={`b${cd}`}
              card={cd}
              x={x}
              y={l.board.y}
              w={bc.w}
              h={bc.h}
              fourColor={fourColor}
              plays={bplays ? bplays.has(cd) : undefined}
              highlight={hl.has(cd)}
              durMs={timing.cardDurMs}
              delayMs={boardDelayMs(i, timing)}
            />
          );
        })}
      </g>

      <PotDisplay x={l.pot.x} y={l.pot.y} pot={view.pot} sidePots={view.sidePots} />

      {view.seats.map((s) => {
        const sp = betSpot(l, s.seat);
        return (
          <ChipStack
            key={`bet${s.seat}`}
            x={sp.x}
            y={sp.y}
            amount={s.bet}
            bb={bb}
            labelSide={l.seats[s.seat].x > l.w / 2 ? 'left' : 'right'}
          />
        );
      })}

      {view.seats.map((s) => (
        <Seat
          key={s.seat}
          seat={s}
          layout={l}
          fourColor={fourColor}
          timing={timing}
          onSelect={onSeat}
        />
      ))}

      {dealerSeat ? (
        <g
          aria-hidden="true"
          class="sim-dealer"
          transform={`translate(${l.seats[dealerSeat.seat].x + l.button[dealerSeat.seat].x} ${l.seats[dealerSeat.seat].y + l.button[dealerSeat.seat].y})`}
        >
          <circle r={11} class="sim-dealer-disc" />
          <text y={4} text-anchor="middle" class="sim-dealer-text">
            D
          </text>
        </g>
      ) : null}

      {l.id === 'landscape' && hero && (hero.handName || hero.lowName) ? (
        <text
          class="sim-hero-felt-name"
          text-anchor="end"
          aria-hidden="true"
          x={l.seats[0].x - 54}
          y={l.seats[0].y - (hero.lowName ? 3 : -4)}
        >
          {hero.handName}
          {hero.lowName ? (
            <tspan x={l.seats[0].x - 54} dy="14">
              {hero.lowName}
            </tspan>
          ) : null}
        </text>
      ) : null}

      {l.heroCards && hero?.cards?.length ? (
        <HeroCardsOnFelt
          cards={hero.cards}
          y={l.heroCards.y}
          cx={l.w / 2}
          fourColor={fourColor}
          plays={hero.plays}
          durMs={timing.cardDurMs}
          dealMs={timing.dealMs}
        />
      ) : null}
    </svg>
  );
}

function HeroCardsOnFelt(p: {
  cards: readonly number[];
  y: number;
  cx: number;
  fourColor?: boolean;
  plays?: readonly number[];
  durMs: number;
  dealMs: number;
}) {
  const n = p.cards.length;
  const { w, h, gap } = cardsRowSize(n, 'felt');
  const x0 = rowStart(p.cx, n, w, gap);
  const plays = p.plays ? new Set(p.plays) : null;
  return (
    <g role="group" aria-label="Your cards">
      {p.cards.map((cd, i) => (
        <Card
          key={cd}
          card={cd}
          x={x0 + i * (w + gap)}
          y={p.y}
          w={w}
          h={h}
          fourColor={p.fourColor}
          plays={plays ? plays.has(cd) : undefined}
          durMs={p.durMs}
          delayMs={i * p.dealMs}
        />
      ))}
    </g>
  );
}
