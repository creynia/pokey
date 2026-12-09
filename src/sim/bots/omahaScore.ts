// Omaha preflop heuristic (simulator 4.3): a cheap 0..~100 score per holding and the exact-by-sampling
// top-percent rank of a score. Its only job is to make bot ranges plausible and stable; it is not
// shown as advice.
import { randBelow, seedRng } from '../engine/rng';
import type { Card, GameId } from '../engine/types';

const PAIR_POINTS = [8, 8, 8, 8.5, 9, 10, 11, 13, 15, 17, 20, 24, 30]; // 22 .. AA

/** Rank positions of a card for connectedness: ace counts high (12) and low (-1). */
function connectedBonus(ranks: readonly number[]): number {
  const set = new Set<number>(ranks);
  if (set.has(12)) set.add(-1);
  const sorted = [...set].sort((a, b) => a - b);
  let s = 0;
  for (let i = 0; i < sorted.length; i++)
    for (let j = i + 1; j < sorted.length; j++) {
      const d = sorted[j]! - sorted[i]!;
      if (d === 1) s += 5;
      else if (d === 2) s += 3;
      else if (d === 3) s += 1;
      else break;
    }
  return s;
}

function dangler(r: number, ranks: readonly number[]): boolean {
  const near = (x: number): boolean =>
    ranks.some((o) => o !== r && Math.abs(o - x) <= 3 && o !== x);
  if (ranks.filter((o) => o === r).length > 1) return false; // part of a pair
  if (near(r)) return false;
  if (r === 12) return !ranks.some((o) => o <= 2); // an ace also connects low
  if (r <= 2) return !ranks.includes(12) && !near(r);
  return true;
}

/** Score of exactly four cards. */
export function score4(hole: readonly Card[], hiLo: boolean): number {
  const ranks = hole.map((c) => c >> 2);
  const suits = hole.map((c) => c & 3);
  let s = 0;
  const count = new Map<number, number>();
  for (const r of ranks) count.set(r, (count.get(r) ?? 0) + 1);
  const pairRanks = [...count]
    .filter(([, n]) => n >= 2)
    .map(([r]) => r)
    .sort((a, b) => b - a);
  if (pairRanks.length > 0) {
    const top = PAIR_POINTS[pairRanks[0]!]!;
    s += hiLo && pairRanks[0]! >= 8 ? top / 2 : top;
    if (pairRanks.length > 1) s += 6;
    const trips = [...count.values()].some((n) => n >= 3);
    if (trips) s -= 10;
  }
  const bySuit = new Map<number, number[]>();
  hole.forEach((c, i) => {
    const su = suits[i]!;
    bySuit.set(su, [...(bySuit.get(su) ?? []), c >> 2]);
  });
  let twoSuits = 0;
  for (const rs of bySuit.values()) {
    if (rs.length >= 3) s -= 6;
    if (rs.length >= 2) {
      twoSuits++;
      s += rs.includes(12) ? 8 : 4;
    }
  }
  if (twoSuits === 2 && [...bySuit.values()].every((rs) => rs.length === 2)) s += 4;
  s += connectedBonus(ranks);
  for (const r of ranks) if (r >= 8) s += 1;
  for (const r of ranks) if (dangler(r, ranks)) s -= 5;
  if (hiLo) {
    const has = (r: number): boolean => ranks.includes(r);
    if (has(12) && has(0)) s += 20;
    if (has(12) && has(1)) s += 12;
    if (has(0) && has(1)) s += 6;
    for (const r of ranks) if (r <= 3 || r === 12) s += 2;
  }
  return s;
}

/** Score of a 4- or 5-card holding (PLO5: best four-card subset plus a quarter of the next best). */
export function omahaScore(hole: readonly Card[], hiLo: boolean): number {
  if (hole.length === 4) return score4(hole, hiLo);
  const subs: number[] = [];
  for (let skip = 0; skip < hole.length; skip++)
    subs.push(
      score4(
        hole.filter((_, i) => i !== skip),
        hiLo,
      ),
    );
  subs.sort((a, b) => b - a);
  return subs[0]! + 0.25 * subs[1]!;
}

const SAMPLE = 20000;
const tables = new Map<string, Float64Array>();

function table(n: 4 | 5, hiLo: boolean): Float64Array {
  const key = `${n}-${hiLo}`;
  const hit = tables.get(key);
  if (hit) return hit;
  let rng = seedRng(0x0badc0de + n * 7 + (hiLo ? 1 : 0));
  const out = new Float64Array(SAMPLE);
  const deck: number[] = Array.from({ length: 52 }, (_, i) => i);
  for (let k = 0; k < SAMPLE; k++) {
    const hand: Card[] = [];
    for (let i = 0; i < n; i++) {
      const [j, r2] = randBelow(rng, 52 - i);
      rng = r2;
      const t = deck[i]!;
      deck[i] = deck[i + j]!;
      deck[i + j] = t;
      hand.push(deck[i]!);
    }
    out[k] = omahaScore(hand, hiLo);
  }
  out.sort();
  tables.set(key, out);
  return out;
}

/** Share (0..100) of random holdings strictly worse than `score` complement: "this hand is in the top x%". */
export function topPercent(game: GameId, hole: readonly Card[]): number {
  const hiLo = game === 'plo8' || game === 'plo5-8';
  const t = table(hole.length as 4 | 5, hiLo);
  const s = omahaScore(hole, hiLo);
  // first index with t[i] > s, then ties count half
  let lo = 0;
  let hi = t.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t[mid]! > s) hi = mid;
    else lo = mid + 1;
  }
  let lo2 = 0;
  let hi2 = t.length;
  while (lo2 < hi2) {
    const mid = (lo2 + hi2) >> 1;
    if (t[mid]! >= s) hi2 = mid;
    else lo2 = mid + 1;
  }
  const above = t.length - lo;
  const ties = lo - lo2;
  return ((above + ties / 2) / t.length) * 100;
}
