// Hold'em range text -> 169 starting-hand class weights.
//
// Notation (the same text the charts use): `22+`, `22-99`, `A2s+`, `K9o+`, `T6s-T9s`, `A6s-ATs`,
// `AKo`, `JTs`, with an optional `:weight` suffix (`A5s:0.5`). Pairs are `XX`, suited `XYs`,
// offsuit `XYo`. `+` raises the lower card up to just below the higher one (pairs up to AA).
//
// This is the bots' own reader for range text: it only needs "weight of the class of this hole
// hand". The 1326-combo grid math builds from the same strings lives in `math/` (R15).
import { RANK_CHARS } from '../engine/types';

/** class key = high rank char, low rank char, 's' | 'o' | '' (pairs): 'AKs', 'T9o', '77'. */
export type ClassKey = string;
export type ClassWeights = ReadonlyMap<ClassKey, number>;

const rankIndex = (ch: string): number => {
  const i = RANK_CHARS.indexOf(ch);
  if (i < 0) throw new Error(`classRange: bad rank '${ch}'`);
  return i;
};

export function classKey(r1: number, r2: number, suited: boolean): ClassKey {
  const hi = Math.max(r1, r2);
  const lo = Math.min(r1, r2);
  if (hi === lo) return RANK_CHARS[hi]! + RANK_CHARS[lo]!;
  return RANK_CHARS[hi]! + RANK_CHARS[lo]! + (suited ? 's' : 'o');
}

/** Number of card combinations in a class: pairs 6, suited 4, offsuit 12. */
export function classCombos(key: ClassKey): number {
  if (key.length === 2) return 6;
  return key[2] === 's' ? 4 : 12;
}

const cache = new Map<string, ClassWeights>();

export function parseClassRange(text: string): ClassWeights {
  const hit = cache.get(text);
  if (hit) return hit;
  const out = new Map<ClassKey, number>();
  for (const raw of text.split(',')) {
    const tok = raw.trim();
    if (!tok) continue;
    const [body, w] = tok.split(':') as [string, string | undefined];
    const weight = w === undefined ? 1 : Number(w);
    if (!(weight >= 0 && weight <= 1)) throw new Error(`classRange: bad weight in '${tok}'`);
    for (const key of expand(body)) out.set(key, weight);
  }
  cache.set(text, out);
  return out;
}

function expand(body: string): ClassKey[] {
  const keys: ClassKey[] = [];
  const dash = body.indexOf('-');
  if (dash > 0) {
    const a = body.slice(0, dash);
    const b = body.slice(dash + 1);
    const ca = single(a);
    const cb = single(b);
    if (ca.pair && cb.pair) {
      for (let r = Math.min(ca.hi, cb.hi); r <= Math.max(ca.hi, cb.hi); r++) keys.push(classKey(r, r, false));
    } else if (!ca.pair && !cb.pair && ca.hi === cb.hi && ca.suit === cb.suit) {
      for (let k = Math.min(ca.lo, cb.lo); k <= Math.max(ca.lo, cb.lo); k++)
        keys.push(classKey(ca.hi, k, ca.suit === 's'));
    } else throw new Error(`classRange: bad span '${body}'`);
    return keys;
  }
  const plus = body.endsWith('+');
  const c = single(plus ? body.slice(0, -1) : body);
  if (!plus) return [classKey(c.hi, c.lo, c.suit === 's')];
  if (c.pair) for (let r = c.hi; r <= 12; r++) keys.push(classKey(r, r, false));
  else for (let k = c.lo; k < c.hi; k++) keys.push(classKey(c.hi, k, c.suit === 's'));
  return keys;
}

function single(s: string): { hi: number; lo: number; pair: boolean; suit: string } {
  if (s.length < 2) throw new Error(`classRange: bad class '${s}'`);
  const a = rankIndex(s[0]!);
  const b = rankIndex(s[1]!);
  if (a === b) return { hi: a, lo: b, pair: true, suit: '' };
  const suit = s[2] ?? '';
  if (suit !== 's' && suit !== 'o') throw new Error(`classRange: '${s}' needs s or o`);
  return { hi: Math.max(a, b), lo: Math.min(a, b), pair: false, suit };
}

/** Weight in [0,1] of a two-card hand (card = rank * 4 + suit) under range text. */
export function holeWeight(text: string, c1: number, c2: number): number {
  const key = classKey(c1 >> 2, c2 >> 2, (c1 & 3) === (c2 & 3));
  return parseClassRange(text).get(key) ?? 0;
}

/** Total combos (weighted) of a range text. */
export function rangeCombos(text: string): number {
  let n = 0;
  for (const [k, w] of parseClassRange(text)) n += classCombos(k) * w;
  return n;
}
