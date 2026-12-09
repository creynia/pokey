import { FULL_DECK, parseCard } from './cards';
import { shuffle } from './rng';
import type { Card, ForcedDeal, RngState, SeatIndex } from './types';

export interface DealtCards {
  hole: Readonly<Partial<Record<SeatIndex, readonly Card[]>>>;
  /** The five board cards (flop x3, turn, river). */
  board: readonly Card[];
}

/**
 * Deals `holeCards` to each seat one card at a time in `dealOrder` (the SB first), then five board
 * cards. Forced cards fill their slots first; the rest of the deck is Fisher-Yates shuffled
 * (exactly 52 - forced - 1 randBelow calls) and fills the free slots in deal order. Duplicate or
 * miscounted forced cards throw.
 */
export function dealDeck(
  rng: RngState,
  dealOrder: readonly SeatIndex[],
  holeCards: number,
  forced?: ForcedDeal,
): [DealtCards, RngState] {
  const n = dealOrder.length;
  const total = n * holeCards + 5;
  const slots: (Card | undefined)[] = new Array<Card | undefined>(total).fill(undefined);
  if (forced?.hole) {
    for (const [k, codes] of Object.entries(forced.hole)) {
      const seat = Number(k) as SeatIndex;
      const pos = dealOrder.indexOf(seat);
      if (pos < 0) throw new Error(`Forced hole for empty seat ${k}`);
      if (!codes || codes.length !== holeCards)
        throw new Error(`Seat ${k} needs exactly ${holeCards} forced hole cards`);
      codes.forEach((code, r) => {
        slots[r * n + pos] = parseCard(code);
      });
    }
  }
  if (forced?.board) {
    if (forced.board.length < 1 || forced.board.length > 5)
      throw new Error('Forced board has 1 to 5 cards');
    forced.board.forEach((code, i) => {
      slots[n * holeCards + i] = parseCard(code);
    });
  }
  const used = slots.filter((c): c is Card => c !== undefined);
  if (new Set(used).size !== used.length) throw new Error('Duplicate card in forced deal');
  const usedSet = new Set(used);
  const rest = FULL_DECK.filter((c) => !usedSet.has(c));
  const [shuffled, next] = shuffle(rng, rest);
  let k = 0;
  const cards = slots.map((c) => c ?? shuffled[k++]!);
  const hole: Partial<Record<SeatIndex, Card[]>> = {};
  dealOrder.forEach((seat, pos) => {
    hole[seat] = Array.from({ length: holeCards }, (_, r) => cards[r * n + pos]!);
  });
  return [{ hole, board: cards.slice(n * holeCards) }, next];
}
