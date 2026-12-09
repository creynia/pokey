// Outs -> odds, exact (curriculum 2.4). `unseen` counts every card the hero cannot see.
import { frac } from '../../math/fraction';
import type { Fraction } from '../../math/types';
import type { GameId } from '../../engine/types';
import { GAMES } from '../../engine/games';

/** Unseen cards after the flop (turn to come): 47 Hold'em, 45 for 4 hole cards, 44 for 5. */
export const unseenOnFlop = (game: GameId): number => 52 - GAMES[game].holeCards - 3;

export const oneCard = (n: number, unseen: number): Fraction => frac(n, unseen);
/** Hit on the river from the turn: n / (unseen - 1). */
export const riverCard = (n: number, unseen: number): Fraction => frac(n, unseen - 1);
/** Hit by the river seeing both cards: 1 - (U-n)(U-1-n) / (U(U-1)). */
export function bothCards(n: number, unseen: number): Fraction {
  const miss = frac((unseen - n) * (unseen - 1 - n), unseen * (unseen - 1));
  return frac(miss.den - miss.num, miss.den);
}
/** Rule of 4 in whole percent; the corrected rule subtracts (n - 8) above 8 outs. */
export const rule4 = (n: number): number => 4 * n;
export const rule4Corrected = (n: number): number => 4 * n - Math.max(0, n - 8);
export const rule2 = (n: number): number => 2 * n;
