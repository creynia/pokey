// Pure copy builders for the advice sheet (curriculum.md section 8; simulator.md 3.5-3.7).
import type { Cents, GameId, SeatIndex } from '../../engine/types';
import type {
  Advice,
  DecisionTier,
  Estimate,
  Fraction,
  OptionAdvice,
  OptionKey,
} from '../../math/types';
import { bbText, evText, joinNames, money, optionLabel, pct, sameOption } from '../text';

export interface AdviceOpponent {
  seat: SeatIndex;
  name: string;
  /** Displayed style: 'Rock'. */
  style?: string;
}
/** What the sheet needs to know about the spot (the container builds it from the hand state). */
export interface AdviceContext {
  game: GameId;
  /** Big blind in cents ($ and bb are shown together). */
  bb: Cents;
  /** Chips in the pot now, including this street's bets. */
  pot: Cents;
  /** Chips a call adds. */
  toCall: Cents;
  /** The hero's chips already in front of them this street. */
  heroCommitted: Cents;
  opponents: readonly AdviceOpponent[];
  /** A check is free: folding then is always flagged. */
  canCheck?: boolean;
}

const num = (f: Fraction): number => Number(f.num) / Number(f.den);
export const ratio1 = (x: number): string => {
  const r = Math.round(x * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};
/** Whole percent in the badge, one decimal in Why?. */
export const pctFrac = (f: Fraction, digits = 0): string => pct(num(f), digits);

export function estimatePct(e: Estimate, digits = 0): string {
  const base = pct(e.value, digits);
  return e.exact ? base : `≈ ${base}`;
}

/** 'vs Rita (Rock) and Sam (TAG)'. */
export function versus(ops: readonly AdviceOpponent[]): string {
  return `vs ${joinNames(ops.map((o) => (o.style ? `${o.name} (${o.style})` : o.name)))}`;
}

export function equityLines(
  a: Advice,
  game: GameId,
  ops: readonly AdviceOpponent[],
  hiLo: boolean,
): { main: string; split: string | null; method: string } {
  const e = a.equity;
  const main = `Your equity ${estimatePct(e.equity)} ${versus(ops)}`;
  const split =
    hiLo && e.lo && e.scoop
      ? `hi ${pct(e.hi.value)} · lo ${pct(e.lo.value)} · scoop ${pct(e.scoop.value)}`
      : null;
  const n = e.equity.n;
  const method =
    e.method === 'exact'
      ? 'exact'
      : e.method === 'exact-over-sample'
        ? 'exact over a sample of their hands'
        : `simulated, n = ${n.toLocaleString('en-US')}`;
  void game;
  return { main, split, method };
}

export function potOddsLine(a: Advice): string | null {
  const p = a.potOdds;
  if (!p) return null;
  return `Pot odds ${ratio1(num(p.ratio))} : 1 → you need ${pctFrac(p.required, 1).replace(/\.0%$/, '%')}`;
}

export function impliedLine(a: Advice, bb: Cents): string | null {
  if (!a.impliedOddsNeeded) return null;
  const x = num(a.impliedOddsNeeded);
  return `You need to win about ${ratio1(x)} bb (${money(Math.round(x * bb))}) more on later streets to make this call break even.`;
}

const kind = (o: OptionKey): string =>
  o.type === 'bet' || o.type === 'raise' ? `${o.type}:${o.preset ?? ''}` : o.type;
/** Baseline vs the exploit (R4): shown only when they differ. */
export function baselineLine(
  a: Advice,
  ops: readonly AdviceOpponent[],
  callAmount?: Cents,
): string | null {
  const b = a.baseline;
  if (!b) return null;
  const sameType = b.option.type === a.best.type;
  const sameSize =
    (b.option.type !== 'bet' && b.option.type !== 'raise') ||
    !b.option.preset ||
    !a.best.preset ||
    b.option.preset === a.best.preset;
  if (sameType && sameSize) return null;
  void kind;
  const styles = [...new Set(ops.map((o) => o.style).filter(Boolean))];
  const who =
    styles.length === 1
      ? `this ${styles[0]}`
      : ops.length === 1
        ? `this ${ops[0]?.name ?? 'player'}`
        : 'this table';
  const src = b.source === 'chart' ? 'chart' : 'pot odds';
  return `Baseline (${src}): ${optionLabel(b.option, callAmount, false)} · Against ${who}: ${optionLabel(a.best, callAmount, false)}`;
}

export function findOption(a: Advice, o: OptionKey): OptionAdvice | undefined {
  return (
    a.options.find((x) => sameOption(x.option, o)) ??
    a.options.find((x) => x.option.type === o.type && x.option.preset === o.preset && o.preset)
  );
}
export const bestOption = (a: Advice): OptionAdvice | undefined =>
  findOption(a, a.best) ?? [...a.options].sort((x, y) => y.ev.value - x.ev.value)[0];

/** The better-alternative card text (simulator.md 3.7), or null for tiers best and close. */
export function alternativeText(
  a: Advice,
  chosen: OptionAdvice,
  ctx: AdviceContext,
): { title: string; body: string } | null {
  if (chosen.tier === 'best' || chosen.tier === 'close') return null;
  const best = bestOption(a);
  if (!best) return null;
  const callAmt = ctx.toCall;
  const bl = optionLabel(best.option, callAmt, true);
  const gain = Math.max(0, best.ev.value - chosen.ev.value);
  const need = a.potOdds ? pctFrac(a.potOdds.required, 0) : null;
  const eq = pct(a.equity.equity.value);
  const aggressive = (t: string) => t === 'bet' || t === 'raise';
  if (chosen.option.type === 'fold' && ctx.canCheck) {
    return {
      title: 'Check instead: it is free.',
      body: 'Folding when you can check costs you your share of the pot.',
    };
  }
  if (aggressive(best.option.type) && aggressive(chosen.option.type)) {
    return {
      title: `${bl} instead of ${optionLabel(chosen.option, callAmt, true)}`,
      body: `${evText(best.ev)} vs ${evText(chosen.ev)}: your action is right, the size isn't.`,
    };
  }
  let body = `${bbText(gain, false)} better on average.`;
  if (best.option.type === 'call' && need)
    body = `Call is better by ${bbText(gain, false)}: you need ${need} and you have about ${eq}.`;
  else if (best.option.type === 'fold' && need)
    body = `Fold is better by ${bbText(gain, false)}: you need ${need} and have about ${eq}.`;
  else if (best.option.type === 'check') body = `Check is better by ${bbText(gain, false)}.`;
  else if (aggressive(best.option.type)) {
    body = `${best.option.type === 'bet' ? 'Betting' : 'Raising'} is best, by ${bbText(gain, false)}.`;
    const passive = a.options.find(
      (o) =>
        (o.option.type === 'call' || o.option.type === 'check') &&
        (o.tier === 'close' || o.tier === 'best'),
    );
    if (passive) body += ` ${passive.option.type === 'call' ? 'Calling' : 'Checking'} is close.`;
  }
  return { title: `${bl} is better`, body };
}

/** A one-sentence verdict under the headline. */
export const TIER_LINE: Record<DecisionTier, string> = {
  best: 'This is the best of your options on average.',
  close: 'Close to the best option.',
  small: 'A small mistake on average.',
  costly: 'This costs real money on average.',
  blunder: 'This is a big mistake on average.',
};

export function modelNote(o: OptionAdvice | undefined): string {
  const base = 'Assumes no betting after this round.';
  if (!o) return base;
  const how =
    o.model === 'closing-exact' || o.model === 'heads-up-exact'
      ? 'Exact over their range.'
      : o.model === 'closing'
        ? 'Equity is simulated.'
        : 'Simulated rollouts.';
  return `${base} ${how}`;
}

/** 'EV ≈ 40% × 10 + 60% × (35% × 24 − 7)' with numbers in bb, or null when the option has no fold-equity data. */
export function evFormula(o: OptionAdvice, ctx: AdviceContext): string | null {
  const f = o.foldEquity;
  if (!f || (o.option.type !== 'bet' && o.option.type !== 'raise') || o.option.to === undefined)
    return null;
  const bb = ctx.bb;
  const b = (o.option.to - ctx.heroCommitted) / bb;
  const pot = ctx.pot / bb;
  const r1 = (x: number) => ratio1(x);
  const potAfter = pot + 2 * b;
  return `EV ≈ ${pct(f.allFold)} × ${r1(pot)} + ${pct(f.called)} × (${pct(f.equityWhenCalled)} × ${r1(potAfter)} − ${r1(b)})${f.raised > 0 ? ` (raises, ${pct(f.raised)}, are counted as calls)` : ''}`;
}
