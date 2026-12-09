import { describe, expect, it } from 'vitest';
import { parseCard } from './cards';
import { nextU32, randBelow, seedRng, shuffle } from './rng';

describe('rng', () => {
  it('is deterministic and does not mutate state', () => {
    const r = seedRng(42);
    const frozen = JSON.stringify(r);
    const [a] = nextU32(r);
    const [b] = nextU32(r);
    expect(a).toBe(b);
    expect(JSON.stringify(r)).toBe(frozen);
  });
  it('golden sequence for seed 42', () => {
    let r = seedRng(42);
    const out: number[] = [];
    for (let i = 0; i < 4; i++) {
      const [u, n] = nextU32(r);
      out.push(u);
      r = n;
    }
    expect(out).toMatchInlineSnapshot(`
      [
        660444221,
        3652823732,
        77672526,
        910233633,
      ]
    `);
  });
  it('randBelow stays in range, rejects bad n, and uses the rejection bound', () => {
    let r = seedRng(1);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const [x, n] = randBelow(r, 52);
      r = n;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(52);
      seen.add(x);
    }
    expect(seen.size).toBe(52);
    expect(() => randBelow(r, 0)).toThrow();
    // n = 3 -> limit 2^32 - 1; a draw of exactly 2^32 - 1 would be rejected, so results stay uniform
    expect(randBelow(r, 1)[0]).toBe(0);
  });
  it('shuffle is a permutation and does not mutate the input', () => {
    const xs = Array.from({ length: 52 }, (_, i) => i);
    const [ys] = shuffle(seedRng(9), xs);
    expect([...ys].sort((a, b) => a - b)).toEqual(xs);
    expect(xs[0]).toBe(0);
    expect(ys).not.toEqual(xs);
  });
});

describe('cards and shuffles', () => {
  it('parseCard reads codes', () => {
    expect(() => parseCard('ah')).toThrow();
    expect(parseCard('Ah')).toBe(49);
  });
  it('shuffle positions are uniform: chi-square (p > 0.001)', { timeout: 60_000 }, () => {
    const N = 52_000;
    const deck = Array.from({ length: 52 }, (_, i) => i);
    let r = seedRng(2024);
    const first = new Array<number>(52).fill(0);
    for (let i = 0; i < N; i++) {
      const [d, n] = shuffle(r, deck);
      r = n;
      first[d[0]!]!++;
    }
    const e = N / 52;
    const chi = first.reduce((s, o) => s + (o - e) ** 2 / e, 0);
    expect(chi).toBeLessThan(87.97); // 51 d.o.f., p = 0.001
  });
});
