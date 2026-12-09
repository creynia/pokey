// The value lists the store validates against, as plain data, so Home's first paint never loads
// simulator code. They mirror the simulator's own lists (engine game ids, bot styles, scene
// modes); tests/app/settings-values.test.ts fails if they ever differ.
import type { GameId, StakesId } from '../sim/engine/types';
import type { BotStyleId, TablePresetId } from '../sim/bots/types';
import type { AdviceMode, ConfirmOn } from '../sim/scene/types';
import type { Pacing } from '../sim/ui/types';

export const GAME_ID_VALUES: readonly GameId[] = ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'];
export const STAKES_IDS: readonly StakesId[] = ['0.5/1', '1/2', '2/5'];
export const BOT_STYLES: readonly BotStyleId[] = ['rock', 'station', 'tag', 'lag', 'maniac'];
export const BOT_PRESETS: readonly TablePresetId[] = ['mixed', 'tight', 'loose', 'custom'];
export const ADVICE_MODES: readonly AdviceMode[] = ['before', 'after', 'never'];
export const CONFIRM_ON: readonly ConfirmOn[] = ['all', 'costly', 'blunder', 'never'];
export const PACINGS: readonly Pacing[] = ['normal', 'fast', 'instant'];
export const FLASH_SESSION_SIZES: readonly (10 | 20 | 50)[] = [10, 20, 50];
