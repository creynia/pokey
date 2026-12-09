import { describe, expect, it } from 'vitest';
import { buildHoldings, drawJoint } from './holdings';
import { Prng } from './prng';
import { holdemRangeOf } from './testkit';

const SUITS = ['s', 'h', 'd', 'c'];
const pair = (r: string): string[] => {
  const out: string[] = [];
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) out.push(`${r}${SUITS[i]} ${r}${SUITS[j]}`);
  return out;
};

describe('drawJoint: multiway sampling is exact under card removal', () => {
  it('AA/KK-heavy ranges: the joint is uniform over disjoint pairs', () => {
    const none = new Uint8Array(52);
    const a = buildHoldings(holdemRangeOf(...pair('A'), ...pair('K')), none, 2);
    const b = buildHoldings(holdemRangeOf(...pair('A')), none, 2);
    // disjoint pairs: AA-AA 6 (ordered), KK-AA 6*6 = 36, so P(opp1 holds KK) = 36 / 42 = 6/7.
    // Redrawing only the clashing opponent (the old scheme) would give 1/2.
    const rng = new Prng(7);
    const used = new Uint8Array(52);
    const pick = new Int32Array(2);
    let kk = 0;
    let aaAa = 0;
    const N = 40000;
    for (let i = 0; i < N; i++) {
      expect(drawJoint([a, b], none, used, () => rng.next(), pick)).toBe(true);
      const c0 = a.cards[pick[0]! * 2]!;
      if (c0 >> 2 === 11) kk++;
      else aaAa++;
    }
    const p = kk / N;
    expect(Math.abs(p - 6 / 7)).toBeLessThan(4 * Math.sqrt(((6 / 7) * (1 / 7)) / N));
    expect(aaAa + kk).toBe(N);
  });
  it('three AA/KK opponents never share a card and each AA combo is equally likely', () => {
    const none = new Uint8Array(52);
    const r = buildHoldings(holdemRangeOf(...pair('A'), ...pair('K')), none, 2);
    const rng = new Prng(3);
    const used = new Uint8Array(52);
    const pick = new Int32Array(3);
    const counts = new Map<number, number>();
    const N = 30000;
    for (let i = 0; i < N; i++) {
      expect(drawJoint([r, r, r], none, used, () => rng.next(), pick)).toBe(true);
      const seen = new Set<number>();
      for (let k = 0; k < 3; k++)
        for (let j = 0; j < 2; j++) {
          const c = r.cards[pick[k]! * 2 + j]!;
          expect(seen.has(c)).toBe(false);
          seen.add(c);
        }
      const f = pick[0]!;
      counts.set(f, (counts.get(f) ?? 0) + 1);
    }
    const exp = N / 12;
    for (const c of counts.values()) expect(Math.abs(c - exp)).toBeLessThan(5 * Math.sqrt(exp));
    expect(counts.size).toBe(12);
  });
  it('returns false instead of looping when the ranges cannot coexist', () => {
    const none = new Uint8Array(52);
    const one = buildHoldings(holdemRangeOf('As Ah'), none, 2);
    const used = new Uint8Array(52);
    const pick = new Int32Array(2);
    const rng = new Prng(1);
    expect(drawJoint([one, one], none, used, () => rng.next(), pick, 50)).toBe(false);
  });
});
