// Counted draws: the unseen cards that complete a straight or better for a hero who has none yet.
import { HAND_CATEGORIES } from '../engine/types';
import type { Card, GameId } from '../engine/types';
import { handValueOf } from '../engine/eval/high';
import { omahaHigh } from '../engine/eval/omaha';
import { GAMES } from '../engine/games';

const STRAIGHT = HAND_CATEGORIES.indexOf('straight');

/**
 * Number of cards that take the hero from below a straight to a straight or better (flush and
 * straight draws, and boat draws from trips). Needs a flop or turn board; 0 otherwise.
 */
export function countDrawOuts(game: GameId, hole: readonly Card[], board: readonly Card[]): number {
  if (board.length < 3 || board.length > 4) return 0;
  const omaha = GAMES[game].holeCards > 2;
  const value = (b: readonly Card[]): number =>
    omaha ? omahaHigh(hole, b) : handValueOf([...hole, ...b]);
  if (value(board) >>> 20 >= STRAIGHT) return 0;
  const seen = new Set<Card>([...hole, ...board]);
  let outs = 0;
  for (let c = 0; c < 52; c++) {
    if (seen.has(c)) continue;
    if (value([...board, c]) >>> 20 >= STRAIGHT) outs++;
  }
  return outs;
}
