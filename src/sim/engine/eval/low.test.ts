import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 120_000 });
import { parseCards } from '../cards';
import { boardAllowsLow, low8, omahaLow } from './low';

const L = (s: string): number | null => low8(parseCards(s));
const OL = (hole: string, board: string): number | null =>
  omahaLow(parseCards(hole), parseCards(board))?.value ?? null;

describe('low8', () => {
  it('packs the five ranks, highest first (smaller wins)', () => {
    expect(L('8s 6d 4c 2h As')).toBe(0x86421);
    expect(L('5s 4d 3c 2h Ad')).toBe(0x54321);
    expect(L('5s 4d 3c 2h Ad')!).toBeLessThan(L('6s 4d 3c 2h Ad')!);
  });
  it('ignores straights and flushes: the wheel in one suit is still the best low', () => {
    expect(L('5s 4s 3s 2s As')).toBe(0x54321);
  });
  it('rejects a nine or higher, and pairs', () => {
    expect(L('9s 6d 4c 2h As')).toBeNull();
    expect(L('8s 8d 4c 2h As')).toBeNull();
    expect(L('Ks 6d 4c 2h As')).toBeNull();
  });
  it('ranks all 56 eight-or-better rank sets strictly in lexicographic order of their sorted ranks', () => {
    const ranks = [1, 2, 3, 4, 5, 6, 7, 8];
    const sets: number[][] = [];
    for (let m = 0; m < 256; m++) {
      const s = ranks.filter((_, i) => m & (1 << i));
      if (s.length === 5) sets.push(s);
    }
    expect(sets).toHaveLength(56);
    const cardOf = (r: number): string => `${r === 1 ? 'A' : r}${'shdc'[r % 4]}`;
    const vals = sets.map((s) => ({ s, v: L(s.map(cardOf).join(' '))! }));
    expect(new Set(vals.map((x) => x.v)).size).toBe(56);
    // Better low = compare highest card first, then next, ...
    const cmp = (a: number[], b: number[]): number => {
      const x = [...a].reverse();
      const y = [...b].reverse();
      for (let i = 0; i < 5; i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
      return 0;
    };
    const sorted = [...vals].sort((p, q) => cmp(p.s, q.s));
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.v).toBeGreaterThan(sorted[i - 1]!.v);
    expect(sorted[0]!.v).toBe(0x54321);
    expect(sorted[55]!.v).toBe(0x87654);
  });
});

describe('omahaLow', () => {
  it('uses exactly two from hand and three from the board', () => {
    // A-2 in hand, 3-5-8 board: 8-5-3-2-A
    expect(OL('As 2d Kc Qh', '3s 5d 8c Kd Qs')).toBe(0x85321);
    // only one low card in hand: no low even though the board has five low cards
    expect(OL('As Kd Kc Qh', '2s 3d 4c 5h 6s')).toBeNull();
    // four low cards in hand but the board has two low cards: no low
    expect(OL('As 2d 3c 4h', '5s Kd Kc Qh Jd')).toBeNull();
  });
  it('picks the best pair and triple, and counterfeiting hurts', () => {
    // board 2 3 4 K K: A-5 in hand makes 5-4-3-2-A; the board deuce does not counterfeit the ace
    expect(OL('As 5d Kc Qh', '2s 3d 4c Kh Kd')).toBe(0x54321);
    // counterfeiting: all five cards must have distinct ranks
    expect(OL('As 2d 6c Kh', 'Ac 2h 7d 4s Qs')).toBe(0x76421);
    expect(OL('As 2d 6c Kh', 'Ac 2h 7d Ks Qs')).toBeNull(); // 6 + board A,2,7: no five distinct
    expect(OL('As 2d Kc Kh', 'Ac 2h 7d Ks Qs')).toBeNull();
  });
  it('a paired low board still gives a low with three distinct low ranks', () => {
    expect(OL('As 2d Kc Qh', '3s 3d 4c 5h Qd')).toBe(0x54321);
  });
  it('board needs three distinct low ranks', () => {
    expect(boardAllowsLow(parseCards('2s 3d Kc Kh Qd'))).toBe(false);
    expect(boardAllowsLow(parseCards('2s 3d 4c Kh Qd'))).toBe(true);
    expect(boardAllowsLow(parseCards('2s 2d 3c 3h Qd'))).toBe(false);
  });
  it('about 664/1105 of boards allow a low (exact count over all 2,598,960 boards)', () => {
    let n = 0;
    for (let a = 0; a < 48; a++)
      for (let b = a + 1; b < 49; b++)
        for (let c = b + 1; c < 50; c++)
          for (let d = c + 1; d < 51; d++)
            for (let e = d + 1; e < 52; e++) if (boardAllowsLow([a, b, c, d, e])) n++;
    expect(n).toBe(1_561_728);
    expect(n / 2_598_960).toBeCloseTo(664 / 1105, 12);
  });
});
