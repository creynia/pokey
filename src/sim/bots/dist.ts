// Turning an "intent" (probabilities for raise / call / fold) into a legal ActionDistribution.
import type { ActionType, Cents, LegalActions } from '../engine/types';
import type { ActionDistribution } from '../math/types';

export interface RaiseChoice {
  to: Cents;
  p: number;
}
/** Probabilities of each family; the remainder folds (or checks when checking is free). */
export interface Intent {
  /** Aggressive options (bet or raise, whichever is legal) with their probabilities. */
  raises: readonly RaiseChoice[];
  /** Probability of calling (or, when no bet is faced, of checking). The rest folds or checks. */
  passive: number;
}

const unit = (u: Cents, x: Cents): Cents => Math.floor(x / u) * u;

/** Clamp a raise-to into the legal window and snap it to the chip unit (never below the minimum). */
export function legalTo(legal: LegalActions, to: Cents, chipUnit: Cents): Cents | null {
  const a = legal.aggressive;
  if (!a) return null;
  const snapped = unit(chipUnit, to);
  return Math.max(a.minTo, Math.min(a.maxTo, snapped));
}

export function buildDistribution(
  legal: LegalActions,
  intent: Intent,
  chipUnit: Cents,
): ActionDistribution {
  const acc = new Map<string, { type: ActionType; to?: Cents; p: number }>();
  const add = (type: ActionType, p: number, to?: Cents): void => {
    if (p <= 0) return;
    const key = `${type}:${to ?? ''}`;
    const cur = acc.get(key);
    if (cur) cur.p += p;
    else acc.set(key, to === undefined ? { type, p } : { type, to, p });
  };
  let raiseTotal = 0;
  const raiseOpts: { to: Cents; p: number }[] = [];
  let dropped = 0;
  for (const r of intent.raises) {
    const to = legalTo(legal, r.to, chipUnit);
    // no raise is legal (facing an all-in, or no chips behind): the hand continues instead of folding
    if (to === null) dropped += Math.max(0, r.p);
    if (to === null || r.p <= 0) continue;
    raiseOpts.push({ to, p: r.p });
    raiseTotal += r.p;
  }
  let passive = Math.max(0, intent.passive) + dropped;
  if (raiseTotal + passive > 1) {
    const k = raiseTotal + passive;
    for (const r of raiseOpts) r.p /= k;
    raiseTotal /= k;
    passive /= k;
  }
  const rest = Math.max(0, 1 - raiseTotal - passive);
  const aggType = legal.aggressive?.type ?? 'raise';
  for (const r of raiseOpts) add(aggType, r.p, r.to);
  if (legal.canCheck) {
    add('check', passive + rest);
  } else {
    // a call is only possible with chips to put in; otherwise the passive mass folds
    if (legal.call > 0) add('call', passive);
    else add('fold', passive);
    add(legal.canFold ? 'fold' : 'call', rest);
  }
  const options = [...acc.values()].sort(
    (a, b) => order(a.type) - order(b.type) || (a.to ?? 0) - (b.to ?? 0),
  );
  const sum = options.reduce((n, o) => n + o.p, 0);
  if (options.length === 0 || sum <= 0) {
    return { options: [legal.canCheck ? { type: 'check', p: 1 } : { type: 'fold', p: 1 }] };
  }
  return { options: options.map((o) => ({ ...o, p: o.p / sum })) };
}

const order = (t: ActionType): number => ['fold', 'check', 'call', 'bet', 'raise'].indexOf(t);
