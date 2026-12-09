// GEN_TABLES=1 npm run gen:tables: exhaustive PLO point shares, checked against the pinned constants.
import { describe, expect, it } from 'vitest';
import { ploOpens, type PloGame, type PloSeat } from '../../src/sim/math/ploPoints';
import { PLO4_SHARES, PLO5_SHARES } from '../../src/sim/math/tables/ploShares';

function shares(game: PloGame): Record<PloSeat, number> {
  const n = game === 'plo4' ? 4 : 5;
  const out: Record<PloSeat, number> = { UTG: 0, HJ: 0, CO: 0, BTN: 0, SB: 0 };
  const seats = Object.keys(out) as PloSeat[];
  const idx: number[] = Array.from({ length: n }, (_, i) => i);
  for (;;) {
    for (const s of seats) if (ploOpens(game, s, idx)) out[s]++;
    let i = n - 1;
    while (i >= 0 && idx[i] === 52 - n + i) i--;
    if (i < 0) break;
    idx[i]!++;
    for (let j = i + 1; j < n; j++) idx[j] = idx[j - 1]! + 1;
  }
  return out;
}

describe.skipIf(!process.env.GEN_TABLES)('PLO point shares (exhaustive)', () => {
  it('PLO4', { timeout: 600000 }, () => {
    expect(shares('plo4')).toEqual(PLO4_SHARES);
  });
  it('PLO5', { timeout: 600000 }, () => {
    expect(shares('plo5')).toEqual(PLO5_SHARES);
  });
});
