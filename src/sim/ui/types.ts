// ===== SimSettings / DEFAULT_SIM_SETTINGS — FROZEN (decisions R9): changes go through main. =====
// Props and events of the Simulator container (table-ui and integration WPs extend these).
import type { AdviceMode, ConfirmOn, SceneConfig } from '../scene/types';
import type { GameId, StakesId } from '../engine/types';
import type { BotStyleId } from '../bots/types';

export type Pacing = 'normal' | 'fast' | 'instant';

/** The slice of the app's `Settings` the simulator reads. It never touches storage (R11). */
export interface SimSettings {
  game: GameId;
  stakes: StakesId;
  /** Styles for seats 1..5 (the hero is seat 0), used when the table preset is `custom`. */
  bots: readonly BotStyleId[];
  adviceMode: AdviceMode;
  confirmOn: ConfirmOn;
  pacing: Pacing;
  reduceMotion: boolean;
  fourColorDeck: boolean;
  sounds: boolean;
}

/** R19 defaults for the simulator's slice of the settings. App `Settings` extends this. */
export const DEFAULT_SIM_SETTINGS: SimSettings = {
  game: 'nlhe',
  stakes: '0.5/1',
  bots: ['rock', 'station', 'tag', 'lag', 'maniac'],
  adviceMode: 'before',
  confirmOn: 'costly',
  pacing: 'normal',
  reduceMotion: false,
  fourColorDeck: false,
  sounds: false,
};

export interface SimulatorProps {
  /** A lesson scene; absent for the free table on `#/play`. */
  scene?: SceneConfig;
  settings: SimSettings;
  onEvent?: (e: SimulatorEvent) => void;
}
export type SimulatorEvent =
  | { type: 'step-completed'; sceneId: string; stepId: string }
  | { type: 'scene-completed'; sceneId: string };
