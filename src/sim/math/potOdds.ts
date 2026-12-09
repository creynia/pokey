// Pot odds, required equity, MDF, bluff break-even, implied odds (simulator.md 3.5). Exact.
import type { Fraction } from './types';
import { div, frac, mul, ONE, sub, add } from './fraction';

/**
 * `callAmt` = chips a call adds, `potIfCall` = pot you can win after calling (LegalActions.potIfCall).
 * Returns null when nothing is faced (callAmt = 0).
 */
export function potOddsOf(
  potIfCall: number,
  callAmt: number,
): { ratio: Fraction; required: Fraction } | null {
  if (callAmt <= 0) return null;
  return {
    // (Pw - C) : C shown as "3 : 1"
    ratio: frac(potIfCall - callAmt, callAmt),
    required: frac(callAmt, potIfCall),
  };
}

/** Required equity C / Pw. */
export const requiredEquity = (callAmt: number, potIfCall: number): Fraction =>
  frac(callAmt, potIfCall);

/** Required equity facing a bet of `b` x the pot before the bet: b / (1 + 2b). */
export function requiredEquityForBet(b: Fraction): Fraction {
  return div(b, add(ONE, mul(frac(2), b)));
}
/** Minimum defence frequency vs a bet of `b` x pot: 1 / (1 + b). */
export function mdf(b: Fraction): Fraction {
  return div(ONE, add(ONE, b));
}
/** Fold rate at which a pure bluff of `b` x pot breaks even: b / (1 + b). */
export function bluffBreakEven(b: Fraction): Fraction {
  return div(b, add(ONE, b));
}
/** Share of a river bet's range that should be bluffs for a balanced bettor: b / (1 + 2b). */
export const balancedBluffShare = requiredEquityForBet;

/** EV of a call that closes the action: E * Pw - C (all values in the same unit). */
export function closingCallEv(equity: Fraction, potIfCall: number, callAmt: number): Fraction {
  return sub(mul(equity, frac(potIfCall)), frac(callAmt));
}
/** EV of a check that closes the street: E * P. */
export function closingCheckEv(equity: Fraction, pot: number): Fraction {
  return mul(equity, frac(pot));
}

/**
 * Chips you must win later (beyond the pot after calling) for the call to break even:
 * from E (Pw + X) - C = 0, X = C / E - Pw. Null when E = 0; may be <= 0 when no help is needed.
 */
export function impliedOddsNeeded(
  equity: Fraction,
  potIfCall: number,
  callAmt: number,
): Fraction | null {
  if (equity.num === 0n) return null;
  return sub(div(frac(callAmt), equity), frac(potIfCall));
}
