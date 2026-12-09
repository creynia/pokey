// Export names must be unique across sim layers (the barrel re-exports every layer with `export *`).
// Public API of the simulator. src/content and src/app import from here (and from the
// sub-module barrels), never from deep files. Append exports only (baton file).
export * from './engine';
export * from './math';
export * from './bots';
export * from './charts';
export * from './flash';
export * from './scene';
export * from './worker';
export { Simulator } from './ui/Simulator';
export type { SimulatorProps, SimulatorEvent } from './ui/types';
export { Say, announce, muteAnnouncements, useAnnounce, useAnnounceFrom } from './ui/announcer';
export type { AnnounceOptions } from './ui/announcer';
