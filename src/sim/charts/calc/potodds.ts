// Pot odds, bluffs and MDF (curriculum 2.5), exact; pot-limit maximum raise (2.6).
import { frac } from '../../math/fraction';
import type { Fraction } from '../../math/types';

/** Bet sizes as a fraction of the pot, [num, den], with the label shown in the tables. */
export const BET_SIZES: readonly { b: Fraction; label: string; ratio: string }[] = [
  { b: frac(1, 4), label: '¼ pot', ratio: '5 : 1' },
  { b: frac(1, 3), label: '⅓ pot', ratio: '4 : 1' },
  { b: frac(1, 2), label: '½ pot', ratio: '3 : 1' },
  { b: frac(2, 3), label: '⅔ pot', ratio: '2.5 : 1' },
  { b: frac(3, 4), label: '¾ pot', ratio: '2.33 : 1' },
  { b: frac(1, 1), label: 'Pot', ratio: '2 : 1' },
  { b: frac(3, 2), label: '1.5× pot', ratio: '1.67 : 1' },
  { b: frac(2, 1), label: '2× pot', ratio: '1.5 : 1' },
];
const one = frac(1);
const add1 = (b: Fraction) => frac(b.num + b.den, b.den); // 1 + b
const add2 = (b: Fraction) => frac(b.den + 2n * b.num, b.den); // 1 + 2b
const over = (x: Fraction, y: Fraction) => frac(x.num * y.den, x.den * y.num);

/** Caller's required equity b / (1 + 2b). */
export const requiredEquity = (b: Fraction): Fraction => over(b, add2(b));
/** Bluffer's break-even fold rate b / (1 + b). */
export const bluffBreakEven = (b: Fraction): Fraction => over(b, add1(b));
/** Minimum defence frequency 1 / (1 + b). */
export const mdf = (b: Fraction): Fraction => over(one, add1(b));
/** Balanced river bluff share equals the caller's required equity. */
export const balancedBluffShare = requiredEquity;

/** Required equity from money (any unit): call / (pot after the bet + call). `pot` is before the bet. */
export function requiredEquityMoney(pot: number, bet: number): Fraction {
  return frac(bet, pot + 2 * bet);
}

/** Implied-odds extra X = C/e - (P + C), P = pot including the bet. */
export function impliedOddsExtra(pot: number, call: number, equity: Fraction): Fraction {
  return frac(BigInt(call) * equity.den - BigInt(pot + call) * equity.num, equity.num);
}

/**
 * Pot-limit maximum raise-to. `pot` is everything in the middle now (including the bet you
 * face), `bet` the highest bet this round, `mine` what you already put in this round.
 */
export function maxRaiseTo(pot: number, bet: number, mine: number): number {
  const toCall = bet - mine;
  return bet + pot + toCall;
}
export const PL_EXAMPLES: readonly {
  spot: string;
  calc: string;
  pot: number;
  bet: number;
  mine: number;
  unit: 'bb' | 'chips';
}[] = [
  {
    spot: 'Blinds 0.5/1, UTG first in',
    calc: 'call 1, pot 2.5; 1 + 2.5',
    pot: 1.5,
    bet: 1,
    mine: 0,
    unit: 'bb',
  },
  {
    spot: 'Blinds 1/2, UTG first in',
    calc: 'call 2, pot 5; 2 + 5',
    pot: 3,
    bet: 2,
    mine: 0,
    unit: 'chips',
  },
  {
    spot: 'Pot 100, opponent bets 50',
    calc: 'call 50, pot 200; 50 + 200',
    pot: 150,
    bet: 50,
    mine: 0,
    unit: 'chips',
  },
  {
    spot: 'Blinds 1/2, UTG limps, BB (2 in) raises',
    calc: 'call 0, pot 5; 2 + 5',
    pot: 5,
    bet: 2,
    mine: 2,
    unit: 'chips',
  },
  {
    spot: 'Blinds 1/2, UTG pots to 7, SB (1 in) re-pots',
    calc: 'call 6, pot 16; 7 + 16',
    pot: 10,
    bet: 7,
    mine: 1,
    unit: 'chips',
  },
];
