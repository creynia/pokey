import { describe, expect, it } from 'vitest';
import { rangeCombos } from './classRange';
import { STYLES } from './styles/data';
import { TAG_BB_VS_BTN, TAG_BTN_VS_OPEN, TAG_OPEN } from './styles/tag';

describe('range text', () => {
  it('TAG open charts have the exact combo counts of decisions R14', () => {
    expect(rangeCombos(TAG_OPEN.UTG)).toBe(238);
    expect(rangeCombos(TAG_OPEN.HJ)).toBe(322);
    expect(rangeCombos(TAG_OPEN.CO)).toBe(466);
    expect(rangeCombos(TAG_OPEN.BTN)).toBe(642);
    expect(rangeCombos(TAG_OPEN.SB)).toBe(502);
  });
  it('TAG facing-a-raise charts have the exact combo counts', () => {
    expect(rangeCombos(TAG_BB_VS_BTN.threeBet)).toBe(78);
    expect(rangeCombos(TAG_BB_VS_BTN.call)).toBe(524);
    expect(rangeCombos(TAG_BTN_VS_OPEN.threeBet)).toBe(38);
    expect(rangeCombos(TAG_BTN_VS_OPEN.call)).toBe(112);
  });
  it('maniac opens 826 combos; rock 98; weights count fractionally', () => {
    expect(rangeCombos(STYLES.maniac.preflop.open.UTG)).toBe(826);
    expect(rangeCombos(STYLES.rock.preflop.open.UTG)).toBe(98);
    expect(rangeCombos('A5s:0.5')).toBe(2);
  });
  it('opening ranges nest UTG < HJ < CO < SB < BTN for tag and are wider for loose styles', () => {
    const c = (s: keyof typeof STYLES, p: 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB') =>
      rangeCombos(STYLES[s].preflop.open[p]);
    for (const p of ['UTG', 'HJ', 'CO', 'BTN', 'SB'] as const) {
      expect(c('lag', p)).toBeGreaterThan(c('tag', p));
      expect(c('tag', p)).toBeGreaterThan(c('rock', p));
      expect(c('maniac', p)).toBeGreaterThan(c('lag', p));
    }
  });
});
