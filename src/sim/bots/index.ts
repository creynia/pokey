export * from './types';
import { todo } from '../engine/todo';
import type { BotStyleId, BotsApi } from './types';

/** Display names (U11). */
export const BOT_STYLE_NAMES: Readonly<Record<BotStyleId, string>> = {
  rock: 'Rock',
  station: 'Calling Station',
  tag: 'TAG',
  lag: 'LAG',
  maniac: 'Maniac',
};

// WP0 stubs with the real signatures (simulator.md §4.1); the bots WP replaces every body.
export const policyFor: BotsApi['policyFor'] = () => todo('bots', 'policyFor');
export const decide: BotsApi['decide'] = () => todo('bots', 'decide');
export const mixedTable: BotsApi['mixedTable'] = () => todo('bots', 'mixedTable');
export const classify: BotsApi['classify'] = () => todo('bots', 'classify');
