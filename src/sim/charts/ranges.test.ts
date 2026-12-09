import { describe, expect, it } from 'vitest';
import { ALL_CLASSES, gridLabel, parseRange, rangeCombos } from './ranges';
import { DEFEND_RANGES, OPEN_RANGES } from './tables/teaching-ranges';
import type { Seat } from './tables/teaching-ranges';

describe('range text', () => {
  it('has 169 distinct classes and 1326 combos', () => {
    expect(new Set(ALL_CLASSES).size).toBe(169);
    expect(rangeCombos(new Set(ALL_CLASSES))).toBe(1326);
    expect(gridLabel(0, 1)).toBe('AKs');
    expect(gridLabel(1, 0)).toBe('AKo');
  });
  it('expands plus and span tokens', () => {
    expect([...parseRange('77+')].sort()).toEqual(
      ['77', '88', '99', 'AA', 'JJ', 'KK', 'QQ', 'TT'].sort(),
    );
    expect([...parseRange('A6s-A8s')].sort()).toEqual(['A6s', 'A7s', 'A8s']);
    expect([...parseRange('K9o+')].sort()).toEqual(['K9o', 'KJo', 'KQo', 'KTo']);
    expect([...parseRange('22-44')].sort()).toEqual(['22', '33', '44']);
    expect(() => parseRange('A5')).toThrow();
  });
  it('open charts: exact combo counts and nesting UTG < HJ < CO < SB < BTN', () => {
    const sets = Object.fromEntries(
      (Object.keys(OPEN_RANGES) as Seat[]).map((k) => [k, parseRange(OPEN_RANGES[k].range)]),
    ) as Record<Seat, Set<string>>;
    for (const k of Object.keys(OPEN_RANGES) as Seat[]) {
      expect(rangeCombos(sets[k]), k).toBe(OPEN_RANGES[k].combos);
    }
    const sub = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));
    expect(sub(sets.utg, sets.hj) && sub(sets.hj, sets.co) && sub(sets.co, sets.sb)).toBe(true);
    expect(sub(sets.sb, sets.btn)).toBe(true);
  });
  it('defend charts: 78/524 and 38/112 combos, disjoint', () => {
    for (const d of Object.values(DEFEND_RANGES)) {
      const t = parseRange(d.threeBet);
      const c = parseRange(d.call);
      expect(rangeCombos(t)).toBe(d.threeBetCombos);
      expect(rangeCombos(c)).toBe(d.callCombos);
      expect([...t].filter((x) => c.has(x))).toEqual([]);
    }
  });
});
