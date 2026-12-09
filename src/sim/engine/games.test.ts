import { describe, expect, it } from 'vitest';
import {
  BUY_IN_BB,
  DEFAULT_STAKES_ID,
  GAMES,
  STAKES,
  buyInCents,
  handRecordId,
  parseHandRecordId,
  snapToUnit,
} from './index';
import { CHIP_UNIT, GAME_IDS } from './types';

describe('game and stakes registries', () => {
  it('has the five game ids with the right hole counts and structures', () => {
    expect(GAME_IDS).toEqual(['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8']);
    expect(Object.values(GAMES).map((g) => [g.id, g.holeCards, g.hiLo])).toEqual([
      ['nlhe', 2, false],
      ['plo4', 4, false],
      ['plo5', 5, false],
      ['plo8', 4, true],
      ['plo5-8', 5, true],
    ]);
    expect(GAMES.nlhe.structure).toBe('no-limit');
    expect(GAMES.plo4.exactlyTwo).toBe(true);
  });
  it('stakes are integer cents on the chip unit, with a 100 bb buy-in', () => {
    expect(CHIP_UNIT).toBe(5);
    expect(DEFAULT_STAKES_ID).toBe('0.5/1');
    for (const s of Object.values(STAKES)) {
      expect(Number.isInteger(s.sb) && Number.isInteger(s.bb)).toBe(true);
      expect(s.sb % CHIP_UNIT).toBe(0);
      expect(s.bb % CHIP_UNIT).toBe(0);
      expect(buyInCents(s)).toBe(s.bb * BUY_IN_BB);
    }
  });
  it('snapToUnit rounds down to the chip unit', () => {
    expect([0, 4, 5, 9, 10, 1234].map(snapToUnit)).toEqual([0, 0, 5, 5, 10, 1230]);
  });
});

describe('hand record ids (R10)', () => {
  it('is `${seed}-${handNo}` and parses back', () => {
    expect(handRecordId(42, 7)).toBe('42-7');
    expect(parseHandRecordId('42-7')).toEqual({ seed: 42, handNo: 7 });
    expect(parseHandRecordId('nope')).toBeNull();
    expect(parseHandRecordId('42-')).toBeNull();
  });
});
