// Fast showdown evaluation for equity loops: allocation-free, board context mutable.
// Hold'em: best five of seven by bit masks. Omaha: exactly two hole + three board cards.
// 8-or-better low: exactly two hole + three board, five distinct ranks <= 8 (ace low).
import { evalMasks } from '../engine/eval/high';
import type { GameId } from '../engine/types';

export const NO_LOW = 0x7fffffff;

/** Low-rank bit of a card (bit 1 = ace ... bit 8 = eight), 0 when nine or higher. */
const LOW_BIT = new Uint16Array(52);
for (let c = 0; c < 52; c++) {
  const r = c >> 2;
  LOW_BIT[c] = r === 12 ? 1 << 1 : r <= 6 ? 1 << (r + 2) : 0;
}
/** Packed low (smaller is better; same packing as the engine's LowValue) of a 5-bit mask. */
const LOW_PACK = new Int32Array(512);
for (let m = 0; m < 512; m++) {
  let v = 0;
  let n = 0;
  for (let r = 8; r >= 1; r--)
    if (m & (1 << r)) {
      v = (v << 4) | r;
      n++;
    }
  LOW_PACK[m] = n === 5 ? v : -1;
}

export interface GameShape {
  holeN: 2 | 4 | 5;
  omaha: boolean;
  hiLo: boolean;
}
export function shapeOf(game: GameId): GameShape {
  switch (game) {
    case 'nlhe':
      return { holeN: 2, omaha: false, hiLo: false };
    case 'plo4':
      return { holeN: 4, omaha: true, hiLo: false };
    case 'plo5':
      return { holeN: 5, omaha: true, hiLo: false };
    case 'plo8':
      return { holeN: 4, omaha: true, hiLo: true };
    default:
      return { holeN: 5, omaha: true, hiLo: true };
  }
}

/** The five-card board as masks, plus Omaha board triples and the board's low mask. */
export class BoardCtx {
  s0 = 0;
  s1 = 0;
  s2 = 0;
  s3 = 0;
  /** 10 triples x 4 suit masks (Omaha). */
  readonly tri = new Int32Array(40);
  lowMask = 0;
  private readonly omaha: boolean;
  constructor(omaha: boolean) {
    this.omaha = omaha;
  }
  /** Sets a full five-card board from `cards[off .. off+5)`. */
  set(cards: ArrayLike<number>, off = 0): void {
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    let low = 0;
    for (let i = 0; i < 5; i++) {
      const c = cards[off + i]!;
      const b = 1 << (c >> 2);
      switch (c & 3) {
        case 0:
          s0 |= b;
          break;
        case 1:
          s1 |= b;
          break;
        case 2:
          s2 |= b;
          break;
        default:
          s3 |= b;
      }
      low |= LOW_BIT[c]!;
    }
    this.s0 = s0;
    this.s1 = s1;
    this.s2 = s2;
    this.s3 = s3;
    this.lowMask = low;
    if (this.omaha) {
      let t = 0;
      const tri = this.tri;
      for (let x = 0; x < 3; x++)
        for (let y = x + 1; y < 4; y++)
          for (let z = y + 1; z < 5; z++) {
            const o = t * 4;
            tri[o] = tri[o + 1] = tri[o + 2] = tri[o + 3] = 0;
            for (const idx of [x, y, z]) {
              const c = cards[off + idx]!;
              tri[o + (c & 3)]! |= 1 << (c >> 2);
            }
            t++;
          }
    }
  }
}

/** Hold'em value: best five of hole + the five board cards. */
export function holdemValue(b: BoardCtx, c1: number, c2: number): number {
  let s0 = b.s0;
  let s1 = b.s1;
  let s2 = b.s2;
  let s3 = b.s3;
  const x = 1 << (c1 >> 2);
  const y = 1 << (c2 >> 2);
  switch (c1 & 3) {
    case 0:
      s0 |= x;
      break;
    case 1:
      s1 |= x;
      break;
    case 2:
      s2 |= x;
      break;
    default:
      s3 |= x;
  }
  switch (c2 & 3) {
    case 0:
      s0 |= y;
      break;
    case 1:
      s1 |= y;
      break;
    case 2:
      s2 |= y;
      break;
    default:
      s3 |= y;
  }
  return evalMasks(s0, s1, s2, s3);
}

/** Omaha high value of `holeN` cards at `cards[off..]`: max over pairs x board triples. */
export function omahaValue(
  b: BoardCtx,
  cards: ArrayLike<number>,
  off: number,
  holeN: number,
): number {
  let best = -1;
  const tri = b.tri;
  for (let i = 0; i < holeN - 1; i++) {
    const ci = cards[off + i]!;
    const bi = 1 << (ci >> 2);
    const si = ci & 3;
    for (let j = i + 1; j < holeN; j++) {
      const cj = cards[off + j]!;
      const bj = 1 << (cj >> 2);
      const sj = cj & 3;
      let p0 = 0;
      let p1 = 0;
      let p2 = 0;
      let p3 = 0;
      if (si === 0) p0 |= bi;
      else if (si === 1) p1 |= bi;
      else if (si === 2) p2 |= bi;
      else p3 |= bi;
      if (sj === 0) p0 |= bj;
      else if (sj === 1) p1 |= bj;
      else if (sj === 2) p2 |= bj;
      else p3 |= bj;
      for (let t = 0; t < 40; t += 4) {
        const v = evalMasks(p0 | tri[t]!, p1 | tri[t + 1]!, p2 | tri[t + 2]!, p3 | tri[t + 3]!);
        if (v > best) best = v;
      }
    }
  }
  return best;
}

/** Best Omaha low (smaller is better) or NO_LOW. */
export function omahaLowValue(
  b: BoardCtx,
  cards: ArrayLike<number>,
  off: number,
  holeN: number,
): number {
  const bl = b.lowMask;
  if (popcount(bl) < 3) return NO_LOW;
  let hl = 0;
  for (let i = 0; i < holeN; i++) hl |= LOW_BIT[cards[off + i]!]!;
  if (popcount(hl) < 2) return NO_LOW;
  let best = NO_LOW;
  for (let a = hl; a; a &= a - 1) {
    const ba = a & -a;
    for (let r = a & (a - 1); r; r &= r - 1) {
      const hm = ba | (r & -r);
      let av = bl & ~hm;
      if (popcount(av) < 3) continue;
      const t1 = av & -av;
      av ^= t1;
      const t2 = av & -av;
      av ^= t2;
      const t3 = av & -av;
      const v = LOW_PACK[hm | t1 | t2 | t3]!;
      if (v < best) best = v;
    }
  }
  return best;
}

export function popcount(x: number): number {
  x -= (x >> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >> 2) & 0x33333333);
  return (((x + (x >> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

/** Per-showdown result in units of 1/120 of the pot (integers: 120/n for n = 1..6 tied winners). */
export interface ShareOut {
  eq: number;
  hi: number;
  lo: number;
  scoop: number;
  lowExists: number;
}

/**
 * Hero is player 0. `hi[i]` high values (larger wins); `lo[i]` low values (smaller wins, NO_LOW for
 * none; ignored unless `hiLo`). Writes the hero's shares to `out`.
 */
export function heroShare(
  hi: ArrayLike<number>,
  lo: ArrayLike<number>,
  n: number,
  hiLo: boolean,
  out: ShareOut,
): void {
  let bestHi = -1;
  let nHi = 0;
  for (let i = 0; i < n; i++) {
    const v = hi[i]!;
    if (v > bestHi) {
      bestHi = v;
      nHi = 1;
    } else if (v === bestHi) nHi++;
  }
  const heroHi = hi[0] === bestHi;
  let loExists = 0;
  let heroLo = false;
  let nLo = 0;
  if (hiLo) {
    let bestLo = NO_LOW;
    for (let i = 0; i < n; i++) {
      const v = lo[i]!;
      if (v < bestLo) {
        bestLo = v;
        nLo = 1;
      } else if (v === bestLo && v !== NO_LOW) nLo++;
    }
    if (bestLo !== NO_LOW) {
      loExists = 1;
      heroLo = lo[0] === bestLo;
    }
  }
  let h = 0;
  let l = 0;
  if (loExists) {
    if (heroHi) h = 60 / nHi;
    if (heroLo) l = 60 / nLo;
  } else if (heroHi) h = 120 / nHi;
  out.hi = h;
  out.lo = l;
  out.eq = h + l;
  out.scoop = h + l === 120 ? 1 : 0;
  out.lowExists = loExists;
}
