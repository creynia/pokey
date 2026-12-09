// Hold'em combo and class indexing shared by ranges, charts and bots (pure data helpers).
import type { Card } from '../engine/types';

/** Rank characters, deuce first (matches RANK_CHARS in the engine: index = rank 0..12). */
const RANKS = '23456789TJQKA';

/** Combo index of two distinct cards: c1 < c2, index = c2 (c2 - 1) / 2 + c1. 0..1325. */
export function comboIndex(a: Card, b: Card): number {
  const c1 = a < b ? a : b;
  const c2 = a < b ? b : a;
  return (c2 * (c2 - 1)) / 2 + c1;
}

/** The two cards of a combo index (c1 < c2). */
export const COMBO_CARDS: readonly (readonly [Card, Card])[] = (() => {
  const out: [Card, Card][] = [];
  for (let c2 = 1; c2 < 52; c2++) for (let c1 = 0; c1 < c2; c1++) out.push([c1, c2]);
  return out;
})();

export const NUM_COMBOS = 1326;
export const NUM_CLASSES = 169;

/**
 * Class id = display index of the 13 x 13 grid: row = 12 - (higher rank), col = 12 - (lower rank)
 * for pairs and suited hands (row <= col, suited above the diagonal), transposed for offsuit.
 * So cell 0 is AA, cell 1 is AKs, cell 13 is AKo, cell 168 is 22.
 */
export function classIdOf(a: Card, b: Card): number {
  const ra = a >> 2;
  const rb = b >> 2;
  const hi = ra > rb ? ra : rb;
  const lo = ra > rb ? rb : ra;
  const suited = (a & 3) === (b & 3);
  const row = 12 - hi;
  const col = 12 - lo;
  return suited || hi === lo ? row * 13 + col : col * 13 + row;
}

/** Class id from ranks (0..12) and suitedness; for pairs `suited` is ignored. */
export function classId(hi: number, lo: number, suited: boolean): number {
  const h = Math.max(hi, lo);
  const l = Math.min(hi, lo);
  const row = 12 - h;
  const col = 12 - l;
  return suited || h === l ? row * 13 + col : col * 13 + row;
}

/** 'AA', 'AKs', 'AKo', '72o'. */
export function classLabel(id: number): string {
  const row = Math.floor(id / 13);
  const col = id % 13;
  if (row === col) return RANKS[12 - row]! + RANKS[12 - row]!;
  const suited = row < col;
  const hi = suited ? row : col;
  const lo = suited ? col : row;
  return RANKS[12 - hi]! + RANKS[12 - lo]! + (suited ? 's' : 'o');
}

/** Number of card combos in a class: 6 pair, 4 suited, 12 offsuit. */
export function classSize(id: number): number {
  const row = Math.floor(id / 13);
  const col = id % 13;
  return row === col ? 6 : row < col ? 4 : 12;
}

/** Class id of every combo index. */
export const COMBO_CLASS: Uint8Array = (() => {
  const t = new Uint8Array(NUM_COMBOS);
  for (let i = 0; i < NUM_COMBOS; i++) {
    const [a, b] = COMBO_CARDS[i]!;
    t[i] = classIdOf(a, b);
  }
  return t;
})();
