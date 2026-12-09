import { describe, expect, it } from 'vitest';
import { parseCards } from '../engine/cards';
import { PLO4_SHARES, PLO5_SHARES } from './tables/ploShares';
import { ploBreakdown, ploOpens, ploPoints, type PloSeat } from './ploPoints';

const pts = (s: string) => ploPoints(parseCards(s));

describe('ploPoints', () => {
  it('scores the lesson examples', () => {
    expect(pts('Kd Qc Jd 3h').total).toBe(1); // three connected cards K-Q-J, a dangler
    expect(pts('Jh Th 9s 8s').total).toBe(3); // double-suited + rundown
    expect(ploBreakdown(pts('Jh Th 9s 8s'))).toBe('double-suited +1, four-card rundown +2 = 3');
    expect(pts('Ah Kh Qs Js Ts').total).toBe(5); // suited ace, ds? no: AhKh + QsJsTs = ds, rundown, broadway
    expect(pts('Ac Ad 9s 5h 2c').total).toBe(3); // suited ace + aces
  });
  it('rules: ace plays low, trips cost two, rainbow rags score nothing', () => {
    expect(pts('Ah 2c 3d 4s').parts.map((p) => p.key)).toContain('rundown');
    expect(pts('9s 9h 9d 2c').parts.map((p) => p.key)).toContain('trips');
    expect(pts('9s 9h 9d 2c').total).toBe(-2);
    expect(pts('Ks 7h 4d 2c').total).toBe(0);
    expect(pts('As Ah Ad Ac').total).toBe(1); // aces +2, four T+ +1, trips -2
  });
  it('seat rules: UTG needs 2, CO a suited ace with 1, BTN 1', () => {
    const h = parseCards('As 8s 5d 2h'); // suited ace only: 1 point
    expect(ploPoints(h).total).toBe(1);
    expect(ploOpens('plo4', 'UTG', h)).toBe(false);
    expect(ploOpens('plo4', 'CO', h)).toBe(true);
    expect(ploOpens('plo4', 'SB', h)).toBe(true);
    expect(ploOpens('plo4', 'BTN', h)).toBe(true);
    expect(ploOpens('plo5', 'BTN', parseCards('As 8s 5d 2h Kc'))).toBe(false);
  });
  it.each([
    ['plo5', 5, 2598960, PLO5_SHARES],
    ['plo4', 4, 270725, PLO4_SHARES],
  ] as const)(
    '%s open shares: seeded sample agrees with the table (4 sigma)',
    (game, k, total, shares) => {
      let seed = 12345;
      const rnd = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const N = 20000;
      const hit: Record<PloSeat, number> = { UTG: 0, HJ: 0, CO: 0, BTN: 0, SB: 0 };
      for (let i = 0; i < N; i++) {
        const hole = new Set<number>();
        while (hole.size < k) hole.add(Math.floor(rnd() * 52));
        const h = [...hole];
        for (const s of Object.keys(hit) as PloSeat[]) if (ploOpens(game, s, h)) hit[s]++;
      }
      for (const [s, exact] of Object.entries(shares) as [PloSeat, number][]) {
        const p = exact / total;
        expect(Math.abs(hit[s] / N - p)).toBeLessThan(4 * Math.sqrt((p * (1 - p)) / N));
      }
    },
  );
  it('pinned shares equal the R16 decision numbers (regenerate with npm run gen:tables)', () => {
    expect(PLO5_SHARES).toEqual({ UTG: 471284, HJ: 471284, CO: 703452, SB: 703452, BTN: 1108960 });
    expect(PLO4_SHARES).toEqual({ UTG: 41270, HJ: 41270, CO: 64414, SB: 64414, BTN: 122221 });
  });
  it('table shape follows the seat rules: looser later, never above the deck', () => {
    for (const [sh, total] of [
      [PLO5_SHARES, 2598960],
      [PLO4_SHARES, 270725],
    ] as const) {
      expect(sh.UTG).toBe(sh.HJ);
      expect(sh.CO).toBe(sh.SB);
      expect(sh.UTG).toBeLessThan(sh.CO);
      expect(sh.CO).toBeLessThan(sh.BTN);
      expect(sh.BTN).toBeLessThan(total);
    }
  });
});
