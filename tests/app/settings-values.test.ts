import { describe, expect, it } from 'vitest';
import * as app from '../../src/app/settingValues';
import { GAMES, STAKES } from '../../src/sim/engine';
import { BOT_STYLE_NAMES } from '../../src/sim/bots';
import { DEFAULT_SETTINGS } from '../../src/app/settings';

// The app keeps plain copies of these lists so Home loads no simulator chunk.
describe("app value lists equal the simulator's", () => {
  it('game ids, stakes and bot styles', () => {
    expect([...app.GAME_ID_VALUES].sort()).toEqual(Object.keys(GAMES).sort());
    expect([...app.STAKES_IDS].sort()).toEqual(Object.keys(STAKES).sort());
    expect([...app.BOT_STYLES].sort()).toEqual(Object.keys(BOT_STYLE_NAMES).sort());
  });
  it('the defaults are members of their lists (R19)', () => {
    expect(app.GAME_ID_VALUES).toContain(DEFAULT_SETTINGS.game);
    expect(DEFAULT_SETTINGS.stakes).toBe('0.5/1');
    expect(app.CONFIRM_ON).toContain(DEFAULT_SETTINGS.confirmOn);
    expect(DEFAULT_SETTINGS.confirmOn).toBe('costly');
    expect(app.PACINGS).toContain(DEFAULT_SETTINGS.pacing);
  });
});
