// Exact counts of starting hands that the PLO points guide opens (decisions R16), over all
// C(52,4) = 270,725 and C(52,5) = 2,598,960 hands. Regenerated and checked by
// tests/gen/ploShares.test.ts (GEN_TABLES=1 npm run gen:tables).
import type { PloSeat } from '../ploPoints';

export const PLO4_SHARES: Readonly<Record<PloSeat, number>> = {
  UTG: 41270,
  HJ: 41270,
  CO: 64414,
  SB: 64414,
  BTN: 122221,
};
export const PLO5_SHARES: Readonly<Record<PloSeat, number>> = {
  UTG: 471284,
  HJ: 471284,
  CO: 703452,
  SB: 703452,
  BTN: 1108960,
};
