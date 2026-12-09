// ===== src/app/settings.ts — FROZEN (decisions R9): changes go through main. =====
// Persisted settings (architecture.md §4.6; decisions.md R19). The shape is a contract (baton):
// `PersistedV1.settings`. The simulator reads only the `SimSettings` slice and never storage (R11).
import { DEFAULT_SIM_SETTINGS } from '../sim/ui/types';
import type { SimSettings } from '../sim/ui/types';
import type { TablePresetId } from '../sim/bots/types';

export type Theme = 'system' | 'light' | 'dark';
export type PracticeTab = 'charts' | 'cards';

export interface Settings extends SimSettings {
  /** Table preset for bot seats: `mixed` is seeded per table; `custom` uses `bots`. */
  botPreset: TablePresetId;
  theme: Theme;
  /** Cards per study session. */
  flashSessionSize: 10 | 20 | 50;
  /** The last Practice sub-tab; unset until the user picks one. */
  practiceTab?: PracticeTab;
  /** Whether the once-ever storage request has been answered. */
  persistAsked: 'no' | 'granted' | 'denied';
}

export const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_SIM_SETTINGS,
  botPreset: 'mixed',
  theme: 'system',
  flashSessionSize: 20,
  persistAsked: 'no',
};
