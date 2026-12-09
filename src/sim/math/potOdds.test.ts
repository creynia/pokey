import { describe, expect, it } from 'vitest';
import { frac } from './fraction';
import {
  balancedBluffShare,
  bluffBreakEven,
  closingCallEv,
  impliedOddsNeeded,
  mdf,
  potOddsOf,
  requiredEquity,
  requiredEquityForBet,
} from './potOdds';
import { oneCard, twoCards } from './outs';
import { isProvisional, tierOf } from './tiers';

const f = (n: number, d: number) => frac(n, d);
const B = [f(1, 4), f(1, 3), f(1, 2), f(2, 3), f(3, 4), f(1, 1), f(3, 2), f(2, 1)];

describe('pot odds (curriculum section 10)', () => {
  it('required equity for bets 1/4..2x pot', () => {
    expect(B.map(requiredEquityForBet)).toEqual([
      f(1, 6),
      f(1, 5),
      f(1, 4),
      f(2, 7),
      f(3, 10),
      f(1, 3),
      f(3, 8),
      f(2, 5),
    ]);
  });
  it('MDF', () => {
    expect(B.map(mdf)).toEqual([
      f(4, 5),
      f(3, 4),
      f(2, 3),
      f(3, 5),
      f(4, 7),
      f(1, 2),
      f(2, 5),
      f(1, 3),
    ]);
  });
  it('bluff break-even fold rate', () => {
    expect(B.map(bluffBreakEven)).toEqual([
      f(1, 5),
      f(1, 4),
      f(1, 3),
      f(2, 5),
      f(3, 7),
      f(1, 2),
      f(3, 5),
      f(2, 3),
    ]);
    expect(balancedBluffShare(f(1, 2))).toEqual(f(1, 4));
  });
  it('BB vs a 2.5 bb open is 3/11; 10 into 15 facing 5 needs 25%', () => {
    // BB posts 1, open to 2.5: call 1.5; pot after call 2.5 + 2.5 + 0.5 = 5.5 ... in cents:
    expect(requiredEquity(150, 550)).toEqual(f(3, 11));
    const o = potOddsOf(2000, 500)!;
    expect(o.required).toEqual(f(1, 4));
    expect(o.ratio).toEqual(f(3, 1));
    expect(potOddsOf(1000, 0)).toBeNull();
  });
  it('EV and implied odds', () => {
    // E = 30%, Pw = 20, C = 5 -> +1 bb
    expect(closingCallEv(f(3, 10), 20, 5)).toEqual(f(1, 1));
    // Pw = 20, C = 5, E = 20% -> X = 5
    expect(impliedOddsNeeded(f(1, 5), 20, 5)).toEqual(f(5, 1));
    // lesson 12: turn flush draw, pot 15, call 5, 9 outs of 46 on the river -> 9/46... EV -25/23 at closing
    expect(closingCallEv(oneCard(9, 46), 20, 5)).toEqual(f(-25, 23));
    // flop all-in: 10 bet into 20 (Pw = 40), two cards, 9 outs
    expect(closingCallEv(twoCards(9, 47), 40, 10)).toEqual(f(4310, 1081));
    expect(impliedOddsNeeded(f(0, 1), 20, 5)).toBeNull();
  });
});

describe('outs (curriculum section 10)', () => {
  it('9 outs: turn / river / both', () => {
    expect(oneCard(9, 47)).toEqual(f(9, 47));
    expect(oneCard(9, 46)).toEqual(f(9, 46));
    expect(twoCards(9, 47)).toEqual(f(378, 1081));
  });
  it('8, 4, 15 outs both; 20 outs PLO4 / PLO5', () => {
    expect(twoCards(8, 47)).toEqual(f(340, 1081));
    expect(twoCards(4, 47)).toEqual(f(178, 1081));
    expect(twoCards(15, 47)).toEqual(f(585, 1081));
    expect(twoCards(20, 45)).toEqual(f(23, 33));
    expect(twoCards(20, 44)).toEqual(f(335, 473));
  });
});

describe('tiers', () => {
  it('boundaries', () => {
    expect(tierOf(0, 0)).toBe('best');
    expect(tierOf(0.05, 0)).toBe('best');
    expect(tierOf(0.051, 0)).toBe('close');
    expect(tierOf(0.5, 0)).toBe('close');
    expect(tierOf(0.51, 0)).toBe('small');
    expect(tierOf(2, 0)).toBe('small');
    expect(tierOf(2.01, 0)).toBe('costly');
    expect(tierOf(6, 0)).toBe('costly');
    expect(tierOf(6.01, 0)).toBe('blunder');
    expect(tierOf(0.2, 0.1)).toBe('best'); // r <= 2 sigma
  });
  it('provisional only when sigma could move the tier', () => {
    expect(isProvisional(1, 0)).toBe(false);
    expect(isProvisional(1, 0.01)).toBe(false);
    expect(isProvisional(2, 0.1)).toBe(true);
  });
});
