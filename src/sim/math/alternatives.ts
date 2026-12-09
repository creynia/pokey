// The better alternative (simulator.md 3.7, curriculum 8): for tiers small and worse, the best
// option phrased by type. Pure data in, plain text out; the UI adds the "Use this" button.
import { toNumber } from './fraction';
import type { Advice, DecisionTier, OptionAdvice, OptionKey } from './types';

export interface Alternative {
  option: OptionKey;
  /** One sentence, e.g. "Call is better by 2.4 bb: you need 25% and you have about 38%." */
  text: string;
  regretBb: number;
}

const WORSE_THAN_CLOSE: readonly DecisionTier[] = ['small', 'costly', 'blunder'];
const PRESET_WORDS: Record<string, string> = {
  min: 'the minimum',
  third: '⅓ pot',
  half: '½ pot',
  'two-thirds': '⅔ pot',
  pot: 'pot',
  'all-in': 'all-in',
  custom: 'a custom size',
};

const keyEq = (a: OptionKey, b: OptionKey): boolean => a.type === b.type && a.to === b.to;
const isAggressive = (o: OptionKey): boolean => o.type === 'bet' || o.type === 'raise';
const pct = (x: number): string => `${Math.round(x * 100)}%`;
const bbText = (x: number): string => x.toFixed(1);

function noun(o: OptionKey): string {
  switch (o.type) {
    case 'fold':
      return 'Fold';
    case 'check':
      return 'Check';
    case 'call':
      return 'Call';
    case 'bet':
      return o.preset ? `Bet ${PRESET_WORDS[o.preset] ?? ''}`.trim() : 'Bet';
    default:
      return o.preset ? `Raise to ${PRESET_WORDS[o.preset] ?? ''}`.trim() : 'Raise';
  }
}

/**
 * The better alternative to `chosen`, or null when the chosen option is within Close of the best
 * (tiers best and close need none). `advice.options` must contain `chosen`.
 */
export function betterAlternative(advice: Advice, chosen: OptionKey): Alternative | null {
  const mine = advice.options.find((o) => keyEq(o.option, chosen));
  if (!mine || !WORSE_THAN_CLOSE.includes(mine.tier)) return null;
  const best = advice.options.find((o) => keyEq(o.option, advice.best));
  if (!best || keyEq(best.option, chosen)) return null;
  const regret = mine.regret.value;
  const eq = advice.equity.equity.value;
  const need = advice.potOdds ? toNumber(advice.potOdds.required) : null;

  // Same action type, only the size differs.
  if (best.option.type === chosen.type && isAggressive(best.option)) {
    const gain = best.ev.value - mine.ev.value;
    return {
      option: best.option,
      regretBb: regret,
      text: `${noun(best.option)} instead of ${chosen.preset ? (PRESET_WORDS[chosen.preset] ?? 'this size') : 'this size'}: +${bbText(gain)} bb; your action is right, the size isn't.`,
    };
  }
  // Aggressive best, passive option within Close.
  if (isAggressive(best.option)) {
    const passive = advice.options.find(
      (o) =>
        (o.option.type === 'call' || o.option.type === 'check') &&
        best.ev.value - o.ev.value <= 0.5,
    );
    if (passive) {
      const word = best.option.type === 'bet' ? 'Betting' : 'Raising';
      return {
        option: best.option,
        regretBb: regret,
        text: `${word} is best; ${passive.option.type === 'call' ? 'calling' : 'checking'} is close.`,
      };
    }
  }
  const diff = best.ev.value - mine.ev.value;
  let tail: string;
  if (best.option.type === 'call' && need !== null) {
    tail = `: you need ${pct(need)} and you have about ${pct(eq)}.`;
  } else if (best.option.type === 'fold' && need !== null) {
    tail = `: you're ${Math.max(0, Math.round((need - eq) * 100))} points short.`;
  } else if (best.option.type === 'check') tail = ': it is free.';
  else if (
    isAggressive(best.option) &&
    advice.options.find((o) => keyEq(o.option, best.option))?.foldEquity
  ) {
    const fe = (advice.options.find((o) => keyEq(o.option, best.option)) as OptionAdvice)
      .foldEquity!;
    tail = `: it wins the pot ${pct(fe.allFold)} of the time right away.`;
  } else tail = '.';
  return {
    option: best.option,
    regretBb: regret,
    text: `${noun(best.option)} is better by ${bbText(diff)} bb${tail}`,
  };
}
