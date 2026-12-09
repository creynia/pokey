import { describe, expect, it } from 'vitest';
import { parseCards } from '../engine/cards';
import { countDrawOuts } from './draws';

const outs = (g: 'nlhe' | 'plo4', hole: string, board: string) =>
  countDrawOuts(g, parseCards(hole), parseCards(board));

describe('countDrawOuts', () => {
  it("Hold'em: flush draw 9, open-ended 8, gutshot 4, made hands 0", () => {
    expect(outs('nlhe', 'Ah Kh', '2h 7h 9c')).toBe(9);
    expect(outs('nlhe', '8c 7d', '9h 6s 2c')).toBe(8);
    expect(outs('nlhe', 'Jc Td', '9h 7s 2c')).toBe(4); // gutshot to the 8
    expect(outs('nlhe', 'Ac Kd', 'Qh Js 2c')).toBe(4); // gutshot to the T
    expect(outs('nlhe', 'Ah Kd', '2c 7s 9d')).toBe(0);
    expect(outs('nlhe', '9h 8h', '7h 6h 5c')).toBe(0); // already a straight
  });
  it('Omaha uses exactly two hole cards', () => {
    expect(outs('plo4', 'Ah Kh 2c 3d', '9h 4h 7s')).toBe(9); // nut flush draw
    expect(outs('plo4', 'Ah 2c 3d 9s', '5h 6h 7h')).toBe(4); // only the fours; one heart is no flush
  });
});
