/**
 * 8-or-better low (simulator.md 2.6). Ace plays low, straights and flushes do not count against a
 * low. `LowValue` packs the five distinct low ranks highest first, one nibble each; smaller wins.
 */
import type { Card, LowValue } from '../types';

/** Low rank of a card (ace = 1, deuce = 2 ... eight = 8), or 0 when it is nine or higher. */
export function lowRankOf(card: Card): number {
  const r = card >> 2;
  if (r === 12) return 1;
  return r <= 6 ? r + 2 : 0;
}

/** Packs a mask of exactly five distinct low ranks (bit i = low rank i, i in 1..8). */
function packLow(mask: number): LowValue {
  let v = 0;
  for (let r = 8; r >= 1; r--) if (mask & (1 << r)) v = (v << 4) | r;
  return v;
}

/** The best (smallest) low from exactly five cards, or null when they do not make an 8-or-better. */
export function low8(cards: readonly Card[]): LowValue | null {
  if (cards.length !== 5) throw new Error(`low8 needs 5 cards, got ${cards.length}`);
  let mask = 0;
  for (const c of cards) {
    const r = lowRankOf(c);
    if (r === 0) return null;
    mask |= 1 << r;
  }
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n === 5 ? packLow(mask) : null;
}

/** Distinct low ranks of a card set with one representative card each, sorted by rank. */
function lowReps(cards: readonly Card[]): { rank: number; card: Card }[] {
  const seen = new Map<number, Card>();
  for (const c of cards) {
    const r = lowRankOf(c);
    if (r !== 0 && !seen.has(r)) seen.set(r, c);
  }
  return [...seen.entries()]
    .map(([rank, card]) => ({ rank, card }))
    .sort((a, b) => a.rank - b.rank);
}

/**
 * Omaha low: exactly two hole cards and three board cards, five distinct low ranks. Returns the
 * best (smallest) value and the cards used (hole pair, then board triple), or null.
 */
export function omahaLow(
  hole: readonly Card[],
  board: readonly Card[],
): { value: LowValue; cards: readonly Card[] } | null {
  const h = lowReps(hole);
  const b = lowReps(board);
  if (h.length < 2 || b.length < 3) return null;
  let best = -1;
  let bestCards: Card[] = [];
  for (let i = 0; i < h.length - 1; i++)
    for (let j = i + 1; j < h.length; j++) {
      const hm = (1 << h[i]!.rank) | (1 << h[j]!.rank);
      for (let x = 0; x < b.length - 2; x++) {
        if (hm & (1 << b[x]!.rank)) continue;
        for (let y = x + 1; y < b.length - 1; y++) {
          if (hm & (1 << b[y]!.rank)) continue;
          for (let z = y + 1; z < b.length; z++) {
            if (hm & (1 << b[z]!.rank)) continue;
            const mask = hm | (1 << b[x]!.rank) | (1 << b[y]!.rank) | (1 << b[z]!.rank);
            const v = packLow(mask);
            if (best < 0 || v < best) {
              best = v;
              bestCards = [h[i]!.card, h[j]!.card, b[x]!.card, b[y]!.card, b[z]!.card];
            }
          }
        }
      }
    }
  return best < 0 ? null : { value: best, cards: bestCards };
}

/** Does a board give anyone a chance of a low (three distinct low ranks)? */
export function boardAllowsLow(board: readonly Card[]): boolean {
  return lowReps(board).length >= 3;
}
