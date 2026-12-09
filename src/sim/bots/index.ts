export * from './types';
import type { BotStyleId, BotsApi } from './types';
import { STYLES } from './styles/data';
import { classifyFull } from './classify';

export { policyFor, decide } from './policy';
export { mixedTable } from './mixed';

/** Display names (U11). */
export const BOT_STYLE_NAMES: Readonly<Record<BotStyleId, string>> = {
  rock: 'Rock',
  station: 'Calling Station',
  tag: 'TAG',
  lag: 'LAG',
  maniac: 'Maniac',
};

export const BOT_STYLES: BotsApi['styles'] = STYLES;

export const classify: BotsApi['classify'] = (game, view, hole) => {
  const c = classifyFull(game, hole, view.hand.board);
  return { made: c.made, draw: c.draw, low: c.low };
};

export { positionOf, positionsOf } from './view';
