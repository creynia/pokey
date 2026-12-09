import { describe, expect, it } from 'vitest';
import { parseCards } from '../engine/cards';
import { ploBreakdown, ploOpens, ploPoints, type PloGame, type PloSeat } from './ploPoints';

const pts = (s: string) => ploPoints(parseCards(s));

function shares(game: PloGame): Record<PloSeat, number> {
  const n = game === 'plo4' ? 4 : 5;
  const out: Record<PloSeat, number> = { UTG: 0, HJ: 0, CO: 0, BTN: 0, SB: 0 };
  const idx: number[] = Array.from({ length: n }, (_, i) => i);
  const seats = Object.keys(out) as PloSeat[];
  const hole = new Array<number>(n);
  for (;;) {
    for (let i = 0; i < n; i++) hole[i] = idx[i]!;
    for (const s of seats) if (ploOpens(game, s, hole)) out[s]++;
    // next combination of 52
    let i = n - 1;
    while (i >= 0 && idx[i] === 52 - n + i) i--;
    if (i < 0) break;
    idx[i]!++;
    for (let j = i + 1; j < n; j++) idx[j] = idx[j - 1]! + 1;
  }
  return out;
}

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
  it('PLO4 open shares over all 270,725 hands (decisions R16): 41,270 / 64,414 / 122,221', () => {
    const s = shares('plo4');
    expect(s.UTG).toBe(41270);
    expect(s.HJ).toBe(41270);
    expect(s.CO).toBe(64414);
    expect(s.SB).toBe(64414);
    expect(s.BTN).toBe(122221);
  });
  it('PLO5 open shares over all 2,598,960 hands (decisions R16): 471,284 / 703,452 / 1,108,960', () => {
    const s = shares('plo5');
    expect(s.UTG).toBe(471284);
    expect(s.HJ).toBe(471284);
    expect(s.CO).toBe(703452);
    expect(s.SB).toBe(703452);
    expect(s.BTN).toBe(1108960);
  });
});
