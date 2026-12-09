// Board context and hand classification (simulator 4.4). Everything here is a pure function of the
// cards the bot can see: its own hole cards and the board. The "opponent holdings" a hand is ranked
// against are all two-card pairs from the cards not on the board, so the context depends on the
// board alone and is shared by every bot and by the advice's range updates (cached per board).
import { boardAllowsLow, handValueOf, omahaHigh, omahaLow } from '../engine';
import { GAMES } from '../engine/games';
import type { Card, GameId } from '../engine/types';
import type { DrawClass, LowClass, MadeClass } from './types';

export interface FullClass {
  made: MadeClass;
  draw: DrawClass;
  /** Probability of completing the draw by the river (0 when no draw). */
  drawEq: number;
  low: LowClass;
  /** A low is possible on this board (hi-lo games). */
  lowPossible: boolean;
}

type Kind = 'holdem' | 'omaha';

interface Context {
  /** Sorted ascending values of every unseen two-card pair on this board. */
  vals: Int32Array;
  /** Value at or above which a holding is `strong` (beaten by at most 3% of pairs). */
  strongAt: number;
  /** Sorted ascending Omaha low values (smaller is better) of pairs that make a low; hi-lo only. */
  lows: Int32Array | null;
  /** Lazily built: next-board `strongAt` thresholds per next card, null when the board is complete. */
  next: Map<Card, number> | null;
}

const cache = new Map<string, Context>();
const MAX_CACHE = 400;

function pairValue(kind: Kind, a: Card, b: Card, board: readonly Card[]): number {
  if (kind === 'holdem') return handValueOf([a, b, ...board]);
  return omahaHigh([a, b], board);
}

function strongThreshold(vals: Int32Array): number {
  const k = Math.max(0, Math.ceil(vals.length * 0.97) - 1);
  return vals[k]!;
}

function build(kind: Kind, board: readonly Card[], hiLo: boolean): Context {
  const dead = new Set<Card>(board);
  const deck: Card[] = [];
  for (let c = 0; c < 52; c++) if (!dead.has(c)) deck.push(c);
  const n = deck.length;
  const vals = new Int32Array((n * (n - 1)) / 2);
  const lowVals: number[] = [];
  const lowOk = hiLo && boardAllowsLow(board);
  let i = 0;
  for (let x = 0; x < n - 1; x++)
    for (let y = x + 1; y < n; y++) {
      vals[i++] = pairValue(kind, deck[x]!, deck[y]!, board);
      if (lowOk) {
        const l = omahaLow([deck[x]!, deck[y]!], board);
        if (l) lowVals.push(l.value);
      }
    }
  vals.sort();
  const lows = lowOk ? Int32Array.from(lowVals).sort() : null;
  return { vals, strongAt: strongThreshold(vals), lows, next: null };
}

function contextFor(kind: Kind, board: readonly Card[], hiLo: boolean): Context {
  const key = `${kind}${hiLo ? 'L' : ''}|${[...board].sort((a, b) => a - b).join(',')}`;
  let ctx = cache.get(key);
  if (ctx) {
    cache.delete(key); // refresh LRU order
    cache.set(key, ctx);
    return ctx;
  }
  ctx = build(kind, board, hiLo);
  cache.set(key, ctx);
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
  return ctx;
}

/** Number of values strictly greater than v in a sorted array. */
function countAbove(vals: Int32Array, v: number): number {
  let lo = 0;
  let hi = vals.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (vals[mid]! > v) hi = mid;
    else lo = mid + 1;
  }
  return vals.length - lo;
}

export function madeClassOf(beatFrac: number): MadeClass {
  if (beatFrac === 0) return 'nutted';
  if (beatFrac <= 0.03) return 'strong';
  if (beatFrac <= 0.15) return 'good';
  if (beatFrac <= 0.4) return 'marginal';
  return 'weak';
}

function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

export function drawClassOf(outs: number, unseen: number): DrawClass {
  const f = outs / unseen;
  if (f >= 0.25) return 'big';
  if (f >= 0.15) return 'normal';
  if (f >= 0.07) return 'small';
  return 'none';
}

/** Full classification of a holding on a flop, turn or river board. */
export function classifyFull(
  game: GameId,
  hole: readonly Card[],
  board: readonly Card[],
): FullClass {
  const def = GAMES[game];
  const kind: Kind = def.holeCards === 2 ? 'holdem' : 'omaha';
  const ctx = contextFor(kind, board, def.hiLo);
  const value = kind === 'holdem' ? handValueOf([...hole, ...board]) : omahaHigh(hole, board);
  const made = madeClassOf(countAbove(ctx.vals, value) / ctx.vals.length);

  // draws: cards that lift the holding to strong or better on the next board
  let draw: DrawClass = 'none';
  let drawEq = 0;
  const toCome = 5 - board.length;
  if (toCome > 0 && made !== 'nutted' && made !== 'strong') {
    const seen = new Set<Card>([...board, ...hole]);
    const next: Map<Card, number> = (ctx.next ??= new Map<Card, number>());
    let outs = 0;
    let unseen = 0;
    for (let c = 0; c < 52; c++) {
      if (seen.has(c)) continue;
      unseen++;
      const nb = [...board, c];
      let t = next.get(c);
      if (t === undefined) {
        t = contextFor(kind, nb, false).strongAt;
        next.set(c, t);
      }
      const v = kind === 'holdem' ? handValueOf([...hole, ...nb]) : omahaHigh(hole, nb);
      if (v >= t) outs++;
    }
    draw = drawClassOf(outs, unseen);
    if (draw !== 'none') drawEq = 1 - choose(unseen - outs, toCome) / choose(unseen, toCome);
  }

  let low: LowClass = 'none';
  const lowPossible = def.hiLo && boardAllowsLow(board);
  if (def.hiLo && lowPossible) {
    const l = omahaLow(hole, board);
    if (l && ctx.lows && ctx.lows.length > 0) {
      // smaller is better: the share of lows strictly better than ours
      let lo = 0;
      let hi = ctx.lows.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (ctx.lows[mid]! < l.value) lo = mid + 1;
        else hi = mid;
      }
      const better = lo / ctx.lows.length;
      low = better === 0 ? 'nut' : better <= 0.1 ? 'good' : 'weak';
    } else if (l) low = 'weak';
  }
  return { made, draw, drawEq, low, lowPossible };
}
