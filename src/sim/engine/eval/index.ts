import { GAMES } from '../games';
import type { Card, GameId, ShowdownHand } from '../types';
import { evaluateN, categoryOf } from './high';
import { omahaBest } from './omaha';
import { omahaLow } from './low';

export * from './high';
export * from './low';
export * from './omaha';

/** Best hand(s) of one player at showdown, with the cards that make them (R: exactly two in Omaha). */
export function evaluateShowdown(
  game: GameId,
  hole: readonly Card[],
  board: readonly Card[],
): ShowdownHand {
  const def = GAMES[game];
  if (hole.length !== def.holeCards) throw new Error(`${game} needs ${def.holeCards} hole cards`);
  if (def.exactlyTwo) {
    const best = omahaBest(hole, board);
    const hi = evaluateN(best.cards);
    const low = def.hiLo ? omahaLow(hole, board) : null;
    return {
      hi: best.value,
      hiCategory: categoryOf(best.value),
      hiCards: hi.best5,
      lo: low ? low.value : null,
      loCards: low ? low.cards : null,
    };
  }
  const h = evaluateN([...hole, ...board]);
  return { hi: h.value, hiCategory: h.category, hiCards: h.best5, lo: null, loCards: null };
}
