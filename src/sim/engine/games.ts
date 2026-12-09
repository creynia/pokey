import { CHIP_UNIT } from './types';
import type { Cents, GameDef, GameId, Stakes, StakesId } from './types';

/** The game registry (simulator.md S1). All Omaha games are pot-limit; NLHE is no-limit. */
export const GAMES: Readonly<Record<GameId, GameDef>> = {
  nlhe: {
    id: 'nlhe',
    label: "No-Limit Hold'em",
    short: 'NLHE',
    holeCards: 2,
    structure: 'no-limit',
    exactlyTwo: false,
    hiLo: false,
  },
  plo4: {
    id: 'plo4',
    label: 'Pot-Limit Omaha',
    short: 'PLO',
    holeCards: 4,
    structure: 'pot-limit',
    exactlyTwo: true,
    hiLo: false,
  },
  plo5: {
    id: 'plo5',
    label: 'PLO5',
    short: 'PLO5',
    holeCards: 5,
    structure: 'pot-limit',
    exactlyTwo: true,
    hiLo: false,
  },
  plo8: {
    id: 'plo8',
    label: 'PLO Hi-Lo',
    short: 'PLO8',
    holeCards: 4,
    structure: 'pot-limit',
    exactlyTwo: true,
    hiLo: true,
  },
  'plo5-8': {
    id: 'plo5-8',
    label: 'Big O',
    short: 'Big O',
    holeCards: 5,
    structure: 'pot-limit',
    exactlyTwo: true,
    hiLo: true,
  },
};

/** Stake presets (simulator.md S2, decisions U9): `0.5/1` is the default; buy-in is 100 bb. */
export const STAKES: Readonly<Record<StakesId, Stakes>> = {
  '0.5/1': { id: '0.5/1', sb: 50, bb: 100 },
  '1/2': { id: '1/2', sb: 100, bb: 200 },
  '2/5': { id: '2/5', sb: 200, bb: 500 },
};
export const DEFAULT_STAKES_ID: StakesId = '0.5/1';
export const BUY_IN_BB = 100;
/** Minimum buy-in for a rebuy or a fresh seat (R12: 20 bb). */
export const MIN_BUY_IN_BB = 20;
export const buyInCents = (stakes: Stakes): Cents => stakes.bb * BUY_IN_BB;

/** Snaps a cent amount down to the chip unit (R1). */
export const snapToUnit = (cents: Cents): Cents => Math.floor(cents / CHIP_UNIT) * CHIP_UNIT;
