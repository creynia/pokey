// Copy and formatting for the table (curriculum.md section 8 wording rules: "about", never "will").
import { formatMoney } from '../engine';
import type { ActionType, Cents, LegalActions, SeatIndex } from '../engine/types';
import type { DecisionTier, Estimate, OptionKey } from '../math/types';
import type { SeatView } from './view';

/** One minus style everywhere: U+2212 (formatMoney's ASCII hyphen is swapped). */
export const money = (c: Cents, sign = false): string =>
  formatMoney(c, { sign }).replace('-', '\u2212');

/** Big blinds with one decimal, ASCII-safe sign: '+1.0 bb', '-2.5 bb'. */
export function bbText(bb: number, sign = true): string {
  const r = Math.round(bb * 10) / 10;
  const s = r < 0 ? '−' : sign && r > 0 ? '+' : '';
  return `${s}${Math.abs(r).toFixed(1)} bb`;
}
/** Estimate as bb; simulated ones carry their 95% range (two standard errors): '+1.0 bb ± 0.4'. */
export function evText(e: Estimate): string {
  const base = bbText(e.value);
  return e.se > 0 ? `${base} ± ${(Math.round(e.se * 20) / 10).toFixed(1)}` : base;
}
/** Folding is worth exactly nothing by definition (simulator.md 3.5): no sign, no error bar. */
export const evOptionText = (type: string, e: Estimate): string =>
  type === 'fold' ? '0.0 bb' : evText(e);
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
export const PRESET_NAME = {
  min: 'minimum',
  third: 'one third pot',
  half: 'half pot',
  'two-thirds': 'two thirds pot',
  pot: 'pot',
  'all-in': 'all-in',
  custom: 'custom',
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

/**
 * Accessible name of a seat plate (simulator.md 5.6). It starts with the visible text in reading
 * order (name or action, stack, style) so WCAG 2.5.3 label-in-name holds, then adds the rest.
 */
export function seatLabel(s: SeatView): string {
  const say = s.won ? (s.wonLabel ?? `Won ${money(s.won)}`) : (s.action ?? null);
  // The visible words come first, space-separated, exactly as drawn (WCAG 2.5.3 label in name).
  const shown = [say ?? s.name, s.status === 'all-in' && s.stack === 0 ? 'All-in' : money(s.stack)];
  if (s.style) shown.push(s.style);
  const bits = [shown.join(' ')];
  if (say) bits.push(s.name);
  bits.push(`seat ${s.seat + 1}`);
  if (s.button) bits.push('dealer button');
  if (s.status === 'folded') bits.push('folded');
  else if (s.status === 'all-in') bits.push('all in');
  else if (s.status === 'sitting-out') bits.push('sitting out');
  if (s.bet > 0) bits.push(`bet ${money(s.bet)}`);
  if (s.acting) bits.push('to act');
  if (s.highlighted) bits.push('highlighted');
  if (s.handName) bits.push(s.handName);
  return bits.join(', ');
}

/** '7-5-3-2-A' from a packed LowValue (five nibbles, highest first, ace = 1). */
export function lowText(v: number): string {
  const out: string[] = [];
  for (let shift = 16; shift >= 0; shift -= 4) {
    const r = (v >> shift) & 0xf;
    out.push(r === 1 ? 'A' : String(r));
  }
  return out.join('-');
}

export const seatIndexLabel = (i: SeatIndex): string => `Seat ${i + 1}`;

/** 'Rita and Sam', 'Rita, Sam and Tom'. */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** 'Uma won $12 (high), Vic won $12 (low)': who won what, for the status line and announcements. */
export function winnersText(
  seats: readonly { name: string; won?: number; wonLabel?: string }[],
): string {
  return seats
    .filter((s) => s.won)
    .map((s) => {
      const label = s.wonLabel ?? `Won ${money(s.won ?? 0)}`;
      return `${s.name} ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
    })
    .join(', ');
}
