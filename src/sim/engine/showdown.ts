import type { Cents, PlayerState, PotAward, SeatIndex, ShowdownHand } from './types';
import { potsOf } from './pots';

/** Seats in order starting left of the button (the odd-chip order, R2). */
export function seatOrderFrom(button: SeatIndex, seats: readonly SeatIndex[]): SeatIndex[] {
  return [...seats].sort((a, b) => ((a - button + 5) % 6) - ((b - button + 5) % 6));
}

/**
 * Splits `amount` among `winners` (already in odd-chip order): each gets floor(units / w) units,
 * leftover units go one each in order, and a sub-unit remainder goes to the first.
 */
export function splitAmount(amount: Cents, winners: readonly SeatIndex[], unit: Cents): Cents[] {
  const w = winners.length;
  const units = Math.floor(amount / unit);
  const sub = amount - units * unit;
  const base = Math.floor(units / w);
  const extra = units - base * w;
  return winners.map((_, i) => (base + (i < extra ? 1 : 0)) * unit + (i === 0 ? sub : 0));
}

function bestOf(
  seats: readonly SeatIndex[],
  key: (s: SeatIndex) => number | null,
  smaller: boolean,
): SeatIndex[] {
  let best: number | null = null;
  let out: SeatIndex[] = [];
  for (const s of seats) {
    const v = key(s);
    if (v === null) continue;
    if (best === null || (smaller ? v < best : v > best)) {
      best = v;
      out = [s];
    } else if (v === best) out.push(s);
  }
  return out;
}

/**
 * Awards every pot. `hands` has the live players' showdown hands (empty `hands` and one live
 * player = a fold-out). Hi-lo: per pot, if anyone eligible has a qualifying low the pot splits,
 * hi half = ceil(units / 2) (R2), otherwise the whole pot goes high.
 */
export function awardPots(
  players: readonly PlayerState[],
  hands: Readonly<Partial<Record<SeatIndex, ShowdownHand>>>,
  hiLo: boolean,
  button: SeatIndex,
  unit: Cents,
): PotAward[] {
  const awards: PotAward[] = [];
  potsOf(players).forEach((pot, idx) => {
    const order = seatOrderFrom(button, pot.eligible);
    if (order.length === 1) {
      awards.push({
        pot: idx,
        amount: pot.amount,
        half: 'whole',
        winners: order,
        shares: [pot.amount],
      });
      return;
    }
    const hiWinners = bestOf(order, (s) => hands[s]?.hi ?? null, false);
    const loWinners = hiLo ? bestOf(order, (s) => hands[s]?.lo ?? null, true) : [];
    if (loWinners.length === 0) {
      awards.push({
        pot: idx,
        amount: pot.amount,
        half: 'whole',
        winners: hiWinners,
        shares: splitAmount(pot.amount, hiWinners, unit),
      });
      return;
    }
    const units = Math.floor(pot.amount / unit);
    const loAmount = Math.floor(units / 2) * unit;
    const hiAmount = pot.amount - loAmount; // odd unit (and any sub-unit) goes high
    awards.push({
      pot: idx,
      amount: hiAmount,
      half: 'hi',
      winners: hiWinners,
      shares: splitAmount(hiAmount, hiWinners, unit),
    });
    awards.push({
      pot: idx,
      amount: loAmount,
      half: 'lo',
      winners: loWinners,
      shares: splitAmount(loAmount, loWinners, unit),
    });
  });
  return awards;
}
