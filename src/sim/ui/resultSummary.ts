// "Your flush wins $48. Low split with Sam: +$6." (simulator.md 5.4 item 4), and the low as text.
import { describeHand } from '../engine';
import type { HandState, SeatIndex } from '../engine/types';
import { money, joinNames } from './text';

/** 0x86421 -> '8-6-4-2-A'. */
export function lowText(lo: number): string {
  return lo
    .toString(16)
    .split('')
    .map((c) => (c === '1' ? 'A' : c))
    .join('-');
}

export function resultLines(
  h: HandState,
  hero: SeatIndex,
  name: (s: SeatIndex) => string,
): string[] {
  const r = h.result;
  if (!r) return [];
  const who = (s: SeatIndex): string => (s === hero ? 'You' : name(s));
  const lines: string[] = [];
  for (const a of r.awards) {
    const half = a.half === 'whole' ? '' : a.half === 'hi' ? ' the high half' : ' the low half';
    const winners = a.winners.map(who);
    const shown = a.winners.map((w) => r.hands[w]).find((x): x is NonNullable<typeof x> => !!x);
    const how =
      r.showdown && shown
        ? a.half === 'lo' && shown.lo !== null
          ? ` with a ${lowText(shown.lo)} low`
          : ` with ${describeHand({ value: shown.hi }).toLowerCase()}`
        : r.showdown
          ? ''
          : ' (everyone else folded)';
    const amounts =
      a.winners.length === 1
        ? money(a.shares[0] ?? a.amount)
        : a.shares.map((x) => money(x)).join(' / ');
    lines.push(
      `${joinNames(winners)} ${winners.length > 1 || winners[0] === 'You' ? 'win' : 'wins'}${half} ${amounts}${how}.`,
    );
  }
  return lines;
}
