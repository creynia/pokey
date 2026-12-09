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
import { joinNames, money, optionLabel, pct, sameOption } from '../text';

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
  /** Heads-up: chips the opponent already has in front of them this street (for the EV formula). */
  opponentCommitted?: Cents;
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

/**
 * 'EV ≈ 40% × 24.5 + 60% × (35% × 84 − 35)' in bb, or null when the option has no fold-equity data
 * or is a multiway rollout. The pot after a call is P + b' + c': b' = the hero's added chips,
 * c' = what the opponent adds by calling (their call minus what they already have in).
 */
export function evFormula(o: OptionAdvice, ctx: AdviceContext): string | null {
  const f = o.foldEquity;
  if (!f || (o.option.type !== 'bet' && o.option.type !== 'raise') || o.option.to === undefined)
    return null;
  if (o.model === 'rollout') return null;
  const bb = ctx.bb;
  const b = (o.option.to - ctx.heroCommitted) / bb;
  const c = Math.max(0, o.option.to - (ctx.opponentCommitted ?? 0)) / bb;
  const pot = ctx.pot / bb;
  return `EV ≈ ${pct(f.allFold)} × ${ratio1(pot)} + ${pct(f.called + f.raised)} × (${pct(f.equityWhenCalled)} × ${ratio1(pot + b + c)} − ${ratio1(b)})`;
}
