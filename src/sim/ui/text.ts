// Copy and formatting for the table (curriculum.md section 8 wording rules: "about", never "will").
import { formatMoney } from '../engine';
import type { ActionType, Cents, LegalActions, SeatIndex } from '../engine/types';
import type { DecisionTier, Estimate, OptionKey } from '../math/types';
import type { SeatView } from './view';

export const money = (c: Cents, sign = false): string => formatMoney(c, { sign });

/** Big blinds with one decimal, ASCII-safe sign: '+1.0 bb', '-2.5 bb'. */
export function bbText(bb: number, sign = true): string {
  const r = Math.round(bb * 10) / 10;
  const s = r < 0 ? '−' : sign && r > 0 ? '+' : '';
  return `${s}${Math.abs(r).toFixed(1)} bb`;
}
/** Estimate as bb with its error bar when simulated: '+1.0 bb ± 0.2'. */
export function evText(e: Estimate): string {
  const base = bbText(e.value);
  return e.se > 0 ? `${base} ± ${(Math.round(e.se * 20) / 10).toFixed(1)}` : base;
}
export const pct = (p: number, digits = 0): string => `${(p * 100).toFixed(digits)}%`;

export const TIER_LABEL: Record<DecisionTier, string> = {
  best: 'Best play',
  close: 'Close',
  small: 'Small mistake',
  costly: 'Costly',
  blunder: 'Blunder',
};
export const TIER_SHORT: Record<DecisionTier, string> = {
  best: 'Best',
  close: 'Close',
  small: 'Small',
  costly: 'Costly',
  blunder: 'Blunder',
};
/** Worst to best, for sorting and "worst tier" in the history. */
export const TIER_RANK: Record<DecisionTier, number> = {
  best: 0,
  close: 1,
  small: 2,
  costly: 3,
  blunder: 4,
};
export const VERDICT_TIER = {
  b: 'best',
  c: 'close',
  s: 'small',
  m: 'costly',
  x: 'blunder',
} as const;

export const PRESET_LABEL = {
  min: 'Min',
  third: '⅓',
  half: '½',
  'two-thirds': '⅔',
  pot: 'Pot',
  'all-in': 'All-in',
  custom: 'Custom',
} as const;
const PRESET_WORDS = {
  min: 'min',
  third: '⅓ pot',
  half: '½ pot',
  'two-thirds': '⅔ pot',
  pot: 'pot',
  'all-in': 'all-in',
  custom: '',
} as const;

export const ACTION_WORD: Record<ActionType, string> = {
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise',
};

/** 'Call $5', 'Raise to $12', 'Bet ½ pot ($6)'. */
export function optionLabel(o: OptionKey, callAmount?: Cents, withPreset = true): string {
  switch (o.type) {
    case 'fold':
    case 'check':
      return ACTION_WORD[o.type];
    case 'call':
      return callAmount ? `Call ${money(callAmount)}` : 'Call';
    case 'bet':
    case 'raise': {
      const verb = o.type === 'bet' ? 'Bet' : 'Raise to';
      const amt = o.to === undefined ? '' : money(o.to);
      const pre = withPreset && o.preset && o.preset !== 'custom' ? PRESET_WORDS[o.preset] : '';
      if (pre && amt) return o.type === 'bet' ? `Bet ${pre} (${amt})` : `Raise ${pre} (${amt})`;
      return amt ? `${verb} ${amt}` : verb;
    }
  }
}
export const sameOption = (a: OptionKey, b: OptionKey): boolean =>
  a.type === b.type && a.to === b.to;

export function legalSummary(l: LegalActions): string {
  const parts: string[] = [];
  if (l.canFold) parts.push('fold');
  if (l.canCheck) parts.push('check');
  if (l.call > 0) parts.push(`call ${money(l.call)}`);
  if (l.aggressive) parts.push(`${l.aggressive.type} from ${money(l.aggressive.minTo)}`);
  return parts.join(', ');
}

/** Accessible name of a seat plate (simulator.md 5.6). */
export function seatLabel(s: SeatView): string {
  const bits = [`Seat ${s.seat + 1}`, s.name];
  if (s.style) bits.push(s.style);
  bits.push(money(s.stack));
  if (s.button) bits.push('dealer button');
  if (s.status === 'folded') bits.push('folded');
  else if (s.status === 'all-in') bits.push('all in');
  else if (s.status === 'sitting-out') bits.push('sitting out');
  if (s.action) bits.push(s.action);
  if (s.bet > 0) bits.push(`bet ${money(s.bet)}`);
  if (s.won) bits.push(`won ${money(s.won)}`);
  if (s.acting) bits.push('to act');
  return bits.join(', ');
}

export const seatIndexLabel = (i: SeatIndex): string => `Seat ${i + 1}`;

/** 'Rita and Sam', 'Rita, Sam and Tom'. */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
