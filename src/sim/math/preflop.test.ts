import { describe, expect, it } from 'vitest';
import { frac } from './fraction';
import {
  hypergeometric,
  pairMakesSetByFlop,
  pairMakesSetByRiver,
  probPair,
  probSomeoneHasAces,
  probSpecificPair,
  probSpecificRanks,
  probSuited,
  suitedFlushByRiver,
  suitedFlushDrawOnFlop,
  suitedFlushOnFlop,
  unpairedPairsUpOnFlop,
} from './preflop';

const f = (n: number, d: number) => frac(n, d);

describe('preflop and flop fractions (curriculum section 10)', () => {
  it('deal probabilities', () => {
    expect(probPair()).toEqual(f(1, 17));
    expect(probSuited()).toEqual(f(4, 17));
    expect(probSpecificPair()).toEqual(f(1, 221));
    expect(probSpecificRanks()).toEqual(f(8, 663));
    // AA, KK, QQ or AK: (6 + 6 + 6 + 16) / 1326
    expect(frac(6n + 6n + 6n + 16n, 1326n)).toEqual(f(1, 39));
  });
  it('someone of six is dealt aces; kings vs aces among five opponents', () => {
    expect(probSomeoneHasAces(6)).toEqual(f(1467, 54145));
    expect(probSomeoneHasAces(5, 2)).toEqual(f(563, 23030));
  });
  it('flop pins', () => {
    expect(pairMakesSetByFlop()).toEqual(f(144, 1225));
    expect(pairMakesSetByRiver()).toEqual(f(47, 245));
    expect(suitedFlushOnFlop()).toEqual(f(33, 3920));
    expect(suitedFlushDrawOnFlop()).toEqual(f(429, 3920));
    expect(suitedFlushByRiver()).toEqual(f(19371, 302680));
    expect(unpairedPairsUpOnFlop()).toEqual(f(227, 700));
  });
  it('hypergeometric sums to one', () => {
    let s = frac(0);
    for (let k = 0; k <= 3; k++) {
      const p = hypergeometric(50, 11, 3, k);
      s = frac(s.num * p.den + p.num * s.den, s.den * p.den);
    }
    expect(s).toEqual(frac(1));
  });
});
