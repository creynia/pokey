import type { Cents, PlayerState, Pot, SeatIndex } from './types';

/** The fields pot maths reads (no hole cards), so public views work too. */
export type PotPlayer = Pick<PlayerState, 'seat' | 'status' | 'committedHand'>;

/**
 * Main pot and side pots by layering `committedHand` (simulator.md 2.5). Folded players' chips stay
 * in the layers they reached; only live (not folded) players are eligible. Adjacent pots with the
 * same eligible set merge.
 */
export function potsOf(players: readonly PotPlayer[]): Pot[] {
  const live = players.filter((p) => p.status !== 'folded' && p.committedHand > 0);
  const levels = [...new Set(live.map((p) => p.committedHand))].sort((a, b) => a - b);
  const pots: { amount: Cents; eligible: SeatIndex[] }[] = [];
  let prev = 0;
  levels.forEach((level, i) => {
    const last = i === levels.length - 1;
    let amount = 0;
    for (const p of players) {
      const hi = last ? p.committedHand : Math.min(p.committedHand, level);
      amount += Math.max(0, hi - prev);
    }
    const eligible = live.filter((p) => p.committedHand >= level).map((p) => p.seat);
    const top = pots[pots.length - 1];
    if (top && top.eligible.join() === eligible.join()) top.amount += amount;
    else pots.push({ amount, eligible });
    prev = level;
  });
  return pots.filter((p) => p.amount > 0);
}

/** Everything in the middle: the sum of all committedHand. */
export function totalPot(players: readonly PotPlayer[]): Cents {
  return players.reduce((s, p) => s + p.committedHand, 0);
}
