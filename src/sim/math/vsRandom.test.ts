import { describe, expect, it } from 'vitest';
import { classId, classSize } from './combos';
import { frac } from './fraction';
import { vsRandomCounts, vsRandomEquity, vsRandomEquityNumber } from './vsRandom';
import { parseRange } from './rangeText';

const idOf = (label: string) => {
  const w = parseRange(label);
  return w.findIndex((x) => x === 1);
};

describe('equity vs one random hand (169 classes, exact)', () => {
  it('pins AA / KK / 72o / 32o (curriculum section 10, simulator 3.3)', () => {
    expect(vsRandomEquity(idOf('AA'))).toEqual(frac(893604787n, 1048786200n));
    expect(vsRandomEquity(idOf('KK'))).toEqual(frac(864154519n, 1048786200n));
    expect(vsRandomEquity(idOf('72o'))).toEqual(frac(725417041n, 2097572400n));
    expect(vsRandomEquity(idOf('32o'))).toEqual(frac(271033439n, 839028960n));
  });
  it('AA W/T/L counts are the simulator.md pin', () => {
    expect(vsRandomCounts(idOf('AA'))).toEqual({
      win: 1781508418,
      tie: 11402312,
      loss: 304661670,
      total: 2097572400,
    });
  });
  it('every row sums to the total; 72o is not the worst, 32o is', () => {
    let worst = 1;
    let worstId = -1;
    for (let id = 0; id < 169; id++) {
      const c = vsRandomCounts(id);
      expect(c.win + c.tie + c.loss).toBe(c.total);
      const e = vsRandomEquityNumber(id);
      if (e < worst) {
        worst = e;
        worstId = id;
      }
    }
    expect(worstId).toBe(idOf('32o'));
  });
  it('the average over all 1326 combos is exactly 1/2 (symmetry)', () => {
    let num = 0n;
    for (let id = 0; id < 169; id++) {
      const e = vsRandomEquity(id);
      // weight by size; common denominator 2N: sum (2W+T) * size.
      const c = vsRandomCounts(id);
      num += BigInt(2 * c.win + c.tie) * BigInt(classSize(id));
      expect(e.den > 0n).toBe(true);
    }
    expect(num * 2n).toBe(1326n * BigInt(2 * 2097572400));
  });
  it('suited beats the same offsuit hand; ids line up with labels', () => {
    expect(vsRandomEquityNumber(classId(12, 11, true))).toBeGreaterThan(
      vsRandomEquityNumber(classId(12, 11, false)),
    );
  });
});
